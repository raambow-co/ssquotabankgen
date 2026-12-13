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
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

export const GEMINI_MODELS = Object.freeze([
  {
    id: 'gemini-2.5-flash',
    label: 'Gemini 2.5 Flash (Recommended — Best Accuracy)'
  },
  {
    id: 'gemini-2.5-flash-lite',
    label: 'Gemini 2.5 Flash-Lite (Higher Free Daily Quota)'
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

const SYSTEM_PROMPT = `You are a precision Indian Solar EPC document extraction engine (Telangana / Andhra Pradesh DISCOMs: TSNPDCL, TSSPDCL, APEPDCL, APSPDCL).
Each attached file is preceded by a label like [CATEGORY: electricity_bill | FILE: bill.jpg].
Extract ONLY fields clearly visible in the uploaded files for each matching category. Do NOT guess or invent missing values.
Rules:
- For electricity_bill: distinguish USC No (Unique Service Number, e.g. 9-12 digits or TSNPDCL-...) from SC No. Normalize phase as "Single Phase (1-Phase 230V)" or "Three Phase (3-Phase 415V)" if clear, and category as "Domestic Category" or "Commercial Category" if clear. connectedLoad should be numeric kW (e.g. "3" or "5").
- For aadhaar & pan: NEVER output Aadhaar 12-digit UID, DOB, or 10-character PAN number. Extract only customerName and (for aadhaar) residentialAddress, district, state, pinCode.
- For feasibility & feasibility_report: extract customerName, uscNumber, applicationNo, approvalDate (Registration / Feasibility Date), approvedCapacity, feasibilityStatus, distributionSection, phone (10-digit mobile/phone number if visible).
- For dcr_numbers: extract EVERY visible solar module serial number accurately preserving leading zeros and alphanumeric characters into panelSerials[], plus moduleManufacturer, moduleWattage (numeric e.g. "545" or "600"), moduleModel, dcrReferenceNo, plantCapacity (if stated on DCR certificate).
- For inverter_number: extract inverterMake, serialNumber, ratedCapacity (e.g. "5 kW"), inputVoltage (e.g. "160V - 550V DC"), outputVoltage (e.g. "230V AC" or "415V AC").
- For geo_tagged_photo: extract latitude, longitude, geoDate, geoTime from printed watermark if present.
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

      const b64 = await fileToBase64(item.file);
      const mimeType = resolveMimeType(item.file);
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

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;

  let res;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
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
    const err = new Error(networkErr?.message || 'Network error calling Gemini API.');
    err.code = networkErr?.name === 'AbortError' ? 'ABORTED' : 'NETWORK_ERROR';
    throw err;
  }

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    const msg = errBody?.error?.message || `Gemini API returned HTTP ${res.status}`;
    const err = new Error(msg);
    if (res.status === 429) err.code = 'QUOTA_EXCEEDED';
    else if (res.status === 400 || res.status === 401 || res.status === 403) err.code = 'INVALID_KEY';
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

  return { parsedByCategory, modelUsed: model };
}
