/**
 * Gemini Multimodal Document Extraction Service
 * Batches all uploaded customer documents (photos + PDFs) into ONE single Gemini API call
 * to maximize free-tier daily quota (RPD) while achieving high extraction accuracy.
 * Falls back cleanly to local PDF.js + Tesseract OCR if no key is set, offline, or quota-limited.
 */

import {
  cleanWhitespace,
  normalizeCustomerName,
  normalizeDistrict,
  normalizeState,
  normalizePinCode,
  normalizeConnectedLoad,
  normalizePhase,
  normalizeCategory,
  normalizeDate
} from './ocrParsers/ocrNormalizer.js';
import { TELANGANA_DISTRICTS, ANDHRA_DISTRICTS } from '../data/defaultData.js';
import { dedupePanelSerials } from './ocrParsers/dcrParser.js';
import { extractExifGeoMetadata } from './ocrParsers/geoTagParser.js';

const GEMINI_API_KEY_STORAGE = 'srimaan_gemini_api_key';
const GEMINI_MODEL_STORAGE = 'srimaan_gemini_model';
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash';

export const GEMINI_MODELS = Object.freeze([
  {
    id: 'gemini-3.5-flash',
    label: 'Gemini 3.5 Flash (Recommended — Best Free-Tier Accuracy)'
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite (Higher Free Daily Quota)'
  },
  {
    id: 'gemini-pro-latest',
    label: 'Gemini Pro Latest (Max Accuracy — Requires Billing/Paid Tier)'
  },
  {
    id: 'gemini-flash-latest',
    label: 'Gemini Flash Latest (Auto-Updated Alias)'
  }
]);

export function getGeminiConfig() {
  let apiKey = '';
  let model = DEFAULT_GEMINI_MODEL;
  try {
    apiKey = (localStorage.getItem(GEMINI_API_KEY_STORAGE) || '').trim();
    const savedModel = (localStorage.getItem(GEMINI_MODEL_STORAGE) || '').trim();
    if (savedModel && GEMINI_MODELS.some((m) => m.id === savedModel)) {
      model = savedModel;
    }
  } catch {
    // ignore storage errors
  }
  if (!apiKey && typeof import.meta !== 'undefined' && import.meta.env?.VITE_GEMINI_API_KEY) {
    apiKey = String(import.meta.env.VITE_GEMINI_API_KEY).trim();
  }
  return { apiKey, model, isConfigured: Boolean(apiKey) };
}

export function saveGeminiConfig({ apiKey, model }) {
  try {
    const trimmedKey = String(apiKey || '').trim();
    if (trimmedKey) {
      localStorage.setItem(GEMINI_API_KEY_STORAGE, trimmedKey);
    } else {
      localStorage.removeItem(GEMINI_API_KEY_STORAGE);
    }
    if (model && GEMINI_MODELS.some((m) => m.id === model)) {
      localStorage.setItem(GEMINI_MODEL_STORAGE, model);
    }
  } catch {
    // ignore storage errors
  }
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error(`Failed to read file "${file?.name || 'document'}"`));
    reader.readAsDataURL(file);
  });
}

function compressImageForGemini(file, maxDimension = 2200, quality = 0.92) {
  return new Promise((resolve) => {
    if (typeof document === 'undefined' || typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          const scale = maxDimension / Math.max(width, height);
          width = Math.max(1, Math.round(width * scale));
          height = Math.max(1, Math.round(height * scale));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        URL.revokeObjectURL(url);
        const commaIdx = dataUrl.indexOf(',');
        resolve({
          mimeType: 'image/jpeg',
          data: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl
        });
      } catch {
        URL.revokeObjectURL(url);
        resolve(null);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

function resolveMimeType(file) {
  const mime = String(file?.type || '').toLowerCase();
  if (mime) return mime;
  const name = String(file?.name || '').toLowerCase();
  if (name.endsWith('.pdf')) return 'application/pdf';
  if (name.endsWith('.png')) return 'image/png';
  if (name.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

function sanitizeCategoryPayload(catId, rawObj = {}) {
  if (!rawObj || typeof rawObj !== 'object') return null;

  const cleanStr = (val) => {
    const s = cleanWhitespace(String(val ?? ''));
    return s && !/^(null|undefined|n\/a|none)$/i.test(s) ? s : '';
  };

  const out = {};
  for (const [k, v] of Object.entries(rawObj)) {
    if (Array.isArray(v)) {
      out[k] = v.map((x) => cleanStr(x)).filter(Boolean);
    } else if (v !== null && v !== undefined) {
      const cleaned = cleanStr(v);
      if (cleaned) out[k] = cleaned;
    }
  }

  if (catId === 'dcr_numbers') {
    const { uniqueSerials, duplicateSerials } = dedupePanelSerials(out.panelSerials || []);
    out.panelSerials = uniqueSerials;
    out.duplicateSerials = duplicateSerials;
  }

  if (out.customerName) {
    out.customerName = normalizeCustomerName(out.customerName);
    if (!out.customerName) delete out.customerName;
  }
  if (out.installationAddress) {
    out.installationAddress = out.installationAddress.replace(/^[\s.,:\-]+/, '').trim();
  }
  if (out.residentialAddress) {
    out.residentialAddress = out.residentialAddress.replace(/^[\s.,:\-]+/, '').trim();
  }
  const addrText = out.installationAddress || out.residentialAddress || '';
  if (out.district) {
    out.district = normalizeDistrict(out.district) || out.district;
  } else if (addrText && (catId === 'electricity_bill' || catId === 'aadhaar')) {
    const lowerAddr = addrText.toLowerCase();
    const matchedDist = [...TELANGANA_DISTRICTS, ...ANDHRA_DISTRICTS].find((d) =>
      lowerAddr.includes(d.toLowerCase())
    );
    if (matchedDist) out.district = matchedDist;
  }
  if (out.state) {
    out.state = normalizeState(out.state) || out.state;
  } else if (out.district && TELANGANA_DISTRICTS.includes(out.district)) {
    out.state = 'TELANGANA';
  }
  if (out.pinCode) {
    out.pinCode = normalizePinCode(out.pinCode) || out.pinCode;
  } else if (addrText) {
    const pinFromAddr = normalizePinCode(addrText);
    if (pinFromAddr) out.pinCode = pinFromAddr;
  }
  if (out.connectedLoad) {
    out.connectedLoad = normalizeConnectedLoad(out.connectedLoad) || out.connectedLoad;
  }
  if (out.phase) {
    out.phase = normalizePhase(out.phase) || out.phase;
  }
  if (out.category) {
    out.category = normalizeCategory(out.category) || out.category;
  }
  if (out.approvalDate) {
    out.approvalDate = normalizeDate(out.approvalDate) || out.approvalDate;
  }
  if (out.phone) {
    const digits = String(out.phone).replace(/[^\d]/g, '');
    out.phone = digits.length >= 10 ? digits.slice(-10) : out.phone;
  }

  // Strict PII protection: never retain Aadhaar UID/DOB or PAN number
  if (catId === 'aadhaar') {
    delete out.aadhaarNumber;
    delete out.uid;
    delete out.dob;
  }
  if (catId === 'pan') {
    delete out.panNumber;
    delete out.pan;
  }

  if (Object.keys(out).length === 0) return null;

  return {
    ...out,
    confidence: 95,
    ocrConfidence: 95,
    extractionMethod: 'gemini-ai'
  };
}

const EXTRACTION_SCHEMA = {
  type: 'OBJECT',
  properties: {
    electricity_bill: {
      type: 'OBJECT',
      properties: {
        customerName: { type: 'STRING' },
        uscNumber: { type: 'STRING' },
        scNumber: { type: 'STRING' },
        installationAddress: { type: 'STRING' },
        district: { type: 'STRING' },
        state: { type: 'STRING' },
        pinCode: { type: 'STRING' },
        connectedLoad: { type: 'STRING' },
        phase: { type: 'STRING' },
        category: { type: 'STRING' },
        existingMeterNumber: { type: 'STRING' },
        poleNumber: { type: 'STRING' },
        distributionSection: { type: 'STRING' },
        phone: { type: 'STRING' }
      }
    },
    aadhaar: {
      type: 'OBJECT',
      properties: {
        customerName: { type: 'STRING' },
        residentialAddress: { type: 'STRING' },
        district: { type: 'STRING' },
        state: { type: 'STRING' },
        pinCode: { type: 'STRING' }
      }
    },
    pan: {
      type: 'OBJECT',
      properties: {
        customerName: { type: 'STRING' }
      }
    },
    feasibility: {
      type: 'OBJECT',
      properties: {
        customerName: { type: 'STRING' },
        uscNumber: { type: 'STRING' },
        applicationNo: { type: 'STRING' },
        approvalDate: { type: 'STRING' },
        approvedCapacity: { type: 'STRING' },
        feasibilityStatus: { type: 'STRING' },
        distributionSection: { type: 'STRING' },
        phone: { type: 'STRING' }
      }
    },
    feasibility_report: {
      type: 'OBJECT',
      properties: {
        customerName: { type: 'STRING' },
        uscNumber: { type: 'STRING' },
        applicationNo: { type: 'STRING' },
        approvalDate: { type: 'STRING' },
        approvedCapacity: { type: 'STRING' },
        feasibilityStatus: { type: 'STRING' },
        distributionSection: { type: 'STRING' },
        poleNumber: { type: 'STRING' },
        dtrDetails: { type: 'STRING' },
        phone: { type: 'STRING' }
      }
    },
    dcr_numbers: {
      type: 'OBJECT',
      properties: {
        moduleManufacturer: { type: 'STRING' },
        moduleWattage: { type: 'STRING' },
        moduleModel: { type: 'STRING' },
        dcrReferenceNo: { type: 'STRING' },
        plantCapacity: { type: 'STRING' },
        panelSerials: {
          type: 'ARRAY',
          items: { type: 'STRING' }
        }
      }
    },
    inverter_number: {
      type: 'OBJECT',
      properties: {
        inverterMake: { type: 'STRING' },
        serialNumber: { type: 'STRING' },
        ratedCapacity: { type: 'STRING' },
        inputVoltage: { type: 'STRING' },
        outputVoltage: { type: 'STRING' }
      }
    },
    net_meter: {
      type: 'OBJECT',
      properties: {
        manufacturer: { type: 'STRING' },
        meterSerialNumber: { type: 'STRING' },
        phase: { type: 'STRING' },
        currentRating: { type: 'STRING' },
        modelNumber: { type: 'STRING' },
        voltageRating: { type: 'STRING' }
      }
    },
    geo_tagged_photo: {
      type: 'OBJECT',
      properties: {
        latitude: { type: 'STRING' },
        longitude: { type: 'STRING' },
        geoDate: { type: 'STRING' },
        geoTime: { type: 'STRING' }
      }
    }
  }
};

const SYSTEM_PROMPT = `You are an expert Indian Solar EPC document vision & extraction engine (Telangana / Andhra Pradesh DISCOMs: TSNPDCL, TSSPDCL, APEPDCL, APSPDCL).
Study the FULL layout of every attached image or PDF carefully before extracting.
Each file is preceded by a label like [CATEGORY: electricity_bill | FILE: bill.jpg].
Extract ONLY real values clearly visible in each document. NEVER include form labels (such as "Name of Applicant", "OF Applicant", "Applicant Name", "Consumer Name", "S/O", "D/O", "W/O", "Address:") inside extracted values. Do NOT guess or invent missing values.

Category-specific rules:
- electricity_bill:
  - customerName: Full person/company name ONLY (no "Name of Applicant", "Mr./Mrs.", or "S/O ..." suffix).
  - uscNumber: Unique Service Number (USC No / UKSC No, typically 9-12 digits or TSNPDCL-...); keep separate from scNumber (Service Connection No).
  - installationAddress: Clean full street/house/locality address without leading dots/commas.
  - district, state, pinCode: Extract from bill or address; normalize state (e.g. TELANGANA or ANDHRA PRADESH) and 6-digit pinCode.
  - connectedLoad: Numeric kW value (e.g. "2 kW", "3 kW", "5 kW").
  - phase: "Single Phase (1-Phase 230V)" or "Three Phase (3-Phase 415V)".
  - category: "Domestic Category" (LT-I), "Commercial Category" (LT-II), or "Industrial Category" (LT-III).
  - existingMeterNumber, poleNumber, distributionSection, phone (if printed).
- aadhaar & pan:
  - NEVER output Aadhaar 12-digit UID, DOB, or 10-character PAN number. Extract ONLY customerName and (for aadhaar) residentialAddress, district, state, pinCode.
- feasibility & feasibility_report:
  - customerName (clean name without "Name of Applicant"), uscNumber, applicationNo, approvalDate (Registration / Feasibility / Approval Date in DD-MM-YYYY), approvedCapacity, feasibilityStatus, distributionSection, phone (10-digit mobile/phone number), poleNumber, dtrDetails.
- dcr_numbers:
  - Study every label, table, or barcode sheet carefully. Extract EVERY visible solar module serial number accurately preserving leading zeros and alphanumeric characters into panelSerials[] (extract ONLY the serial code itself, e.g. from "MI2610243C5956 (635 Wp)" extract "MI2610243C5956" without "(635 Wp)"), plus moduleManufacturer (the actual solar cell/panel manufacturer such as Mundra Solar / Adani / Waaree, not the EPC vendor logo), moduleWattage (numeric watts e.g. "545", "600", or "635"), moduleModel, dcrReferenceNo, plantCapacity (if stated).
- inverter_number:
  - Extract inverterMake (brand + model), serialNumber, ratedCapacity (e.g. "5 kW"), inputVoltage (e.g. "160V - 550V DC"), outputVoltage (e.g. "230V AC" or "415V AC").
- net_meter:
  - Extract manufacturer, meterSerialNumber, phase, currentRating, modelNumber, voltageRating.
- geo_tagged_photo:
  - Extract latitude, longitude, geoDate, geoTime from printed watermark if present.
- Leave any category or field empty/omitted if no document was provided for that category or the value is not clearly readable.`;

/**
 * Verify a Gemini API key with a minimal models list / generate check.
 */
export async function testGeminiApiKey(apiKey) {
  const key = String(apiKey || '').trim();
  if (!key) return { ok: false, error: 'Please enter a Gemini API key.' };

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`
    );
    if (res.ok) {
      return { ok: true };
    }
    const errBody = await res.json().catch(() => ({}));
    const msg = errBody?.error?.message || `HTTP ${res.status}`;
    return { ok: false, error: msg };
  } catch (err) {
    return { ok: false, error: err?.message || 'Network error while verifying key.' };
  }
}

/**
 * Batch-extract all uploaded document slots in ONE Gemini API call.
 * @param {Array<{ slot: object, items: Array<object> }>} slotEntries
 */
export async function extractDocumentsWithGemini(slotEntries, { apiKey, model = DEFAULT_GEMINI_MODEL, signal } = {}) {
  const key = String(apiKey || '').trim();
  if (!key) {
    const err = new Error('Gemini API key is not configured.');
    err.code = 'NO_KEY';
    throw err;
  }

  const parts = [{ text: SYSTEM_PROMPT }];
  const includedCategories = new Set();
  const exifFallback = {};

  for (const { slot, items } of slotEntries) {
    if (!slot?.requiresOcr || !Array.isArray(items) || items.length === 0) continue;
    includedCategories.add(slot.categoryId);

    for (const item of items) {
      if (slot.categoryId === 'geo_tagged_photo' && item.kind !== 'pdf' && item.file) {
        try {
          const buf = await item.file.arrayBuffer();
          const exif = extractExifGeoMetadata(buf);
          if (exif && (exif.latitude || exif.longitude)) {
            Object.assign(exifFallback, exif);
          }
        } catch {
          // ignore EXIF read errors
        }
      }

      let mimeType = resolveMimeType(item.file);
      let b64 = '';
      if (mimeType.startsWith('image/')) {
        const compressed = await compressImageForGemini(item.file);
        if (compressed) {
          mimeType = compressed.mimeType;
          b64 = compressed.data;
        }
      }
      if (!b64) {
        b64 = await fileToBase64(item.file);
      }
      parts.push({
        text: `[CATEGORY: ${slot.categoryId} | FILE: ${item.name}]`
      });
      parts.push({
        inlineData: {
          mimeType,
          data: b64
        }
      });
    }
  }

  if (includedCategories.size === 0) {
    return { parsedByCategory: {}, modelUsed: model };
  }

  const candidateModels = Array.from(
    new Set([model, 'gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest'])
  );

  let res = null;
  let modelUsed = model;
  let lastErrorBody = null;

  for (const tryModel of candidateModels) {
    modelUsed = tryModel;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(tryModel)}:generateContent?key=${encodeURIComponent(key)}`;

    const modelController = new AbortController();
    const timeoutId = setTimeout(() => modelController.abort('MODEL_TIMEOUT'), 25000);
    const onParentAbort = () => modelController.abort('PARENT_ABORT');
    if (signal) {
      if (signal.aborted) {
        clearTimeout(timeoutId);
        const err = new Error('Extraction aborted.');
        err.code = 'ABORTED';
        throw err;
      }
      signal.addEventListener('abort', onParentAbort, { once: true });
    }

    try {
      res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: modelController.signal,
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json',
            responseSchema: EXTRACTION_SCHEMA
          }
        })
      });
    } catch (networkErr) {
      clearTimeout(timeoutId);
      if (signal) signal.removeEventListener('abort', onParentAbort);
      if (signal?.aborted) {
        const err = new Error('Extraction cancelled.');
        err.code = 'ABORTED';
        throw err;
      }
      // On per-model timeout or transient network error, try next fallback model
      lastErrorBody = { error: { message: networkErr?.message || 'Request timed out' } };
      res = null;
      continue;
    }

    clearTimeout(timeoutId);
    if (signal) signal.removeEventListener('abort', onParentAbort);

    if (res.ok) break;
    lastErrorBody = await res.json().catch(() => ({}));
    if (![404, 429, 500, 502, 503, 504].includes(res.status)) break;
  }

  if (!res || !res.ok) {
    const msg = lastErrorBody?.error?.message || `Gemini API returned HTTP ${res?.status || 'error'}`;
    const err = new Error(msg);
    if (res?.status === 429) err.code = 'QUOTA_EXCEEDED';
    else if (res?.status === 400 || res?.status === 401 || res?.status === 403) err.code = 'INVALID_KEY';
    else err.code = 'API_ERROR';
    throw err;
  }

  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  if (!rawText) {
    const err = new Error('Gemini returned an empty extraction response.');
    err.code = 'EMPTY_RESPONSE';
    throw err;
  }

  let parsedJson = {};
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    const err = new Error('Gemini returned invalid JSON.');
    err.code = 'PARSE_ERROR';
    throw err;
  }

  const parsedByCategory = {};
  for (const catId of includedCategories) {
    let sanitized = sanitizeCategoryPayload(catId, parsedJson[catId]);
    if (catId === 'geo_tagged_photo' && (exifFallback.latitude || exifFallback.longitude)) {
      sanitized = {
        ...(sanitized || { confidence: 95, ocrConfidence: 95, extractionMethod: 'gemini-ai' }),
        latitude: exifFallback.latitude || sanitized?.latitude || '',
        longitude: exifFallback.longitude || sanitized?.longitude || '',
        geoDate: exifFallback.geoDate || sanitized?.geoDate || '',
        geoTime: exifFallback.geoTime || sanitized?.geoTime || ''
      };
    }
    if (sanitized) {
      parsedByCategory[catId] = sanitized;
    }
  }

  return { parsedByCategory, modelUsed };
}
