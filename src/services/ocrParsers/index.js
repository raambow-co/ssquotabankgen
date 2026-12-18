/**
 * Document Parser Registry & Multi-Image Aggregator (Brick 2.2)
 * Exposes all 10 Smart Auto-Fill document categories and routes OCR results
 * cleanly to category-specific parsers.
 */

import { parseElectricityBill } from './electricityBillParser.js';
import { parseAadhaarCard } from './aadhaarParser.js';
import { parsePanCard } from './panParser.js';
import { parseFeasibility } from './feasibilityParser.js';
import { parseFeasibilityReport } from './feasibilityReportParser.js';
import { parseDcrDocument, dedupePanelSerials } from './dcrParser.js';
import { parseInverterNameplate } from './inverterParser.js';
import { parseGeoTaggedPhoto, extractExifGeoMetadata } from './geoTagParser.js';
import { parseNetMeter } from './netMeterParser.js';

export const DOCUMENT_CATEGORIES = Object.freeze([
  {
    id: 'electricity_bill',
    label: 'Electricity Bill',
    multiple: false,
    requiresOcr: true,
    description: 'Primary source for USC No, customer name, installation address, connected load, phase, existing meter & pole number.'
  },
  {
    id: 'aadhaar',
    label: 'Aadhaar Card — Front and Back',
    multiple: true,
    requiresOcr: true,
    description: 'Supporting identity & residential address verification (Aadhaar UID & DOB are automatically discarded).'
  },
  {
    id: 'pan',
    label: 'PAN Card',
    multiple: false,
    requiresOcr: true,
    description: 'Supporting customer name verification only (PAN number is discarded).'
  },
  {
    id: 'feasibility',
    label: 'Feasibility',
    multiple: false,
    requiresOcr: true,
    description: 'Extracts feasibility registration no, approval date, approved capacity, and status.'
  },
  {
    id: 'feasibility_report',
    label: 'Feasibility Report',
    multiple: false,
    requiresOcr: true,
    description: 'Detailed DISCOM technical feasibility inspection details, DTR/pole, and application references.'
  },
  {
    id: 'dcr_numbers',
    label: 'DCR Numbers',
    multiple: true,
    requiresOcr: true,
    description: 'Upload one or more module label / DCR photos to extract manufacturer, wattage, and deduplicated serial numbers.'
  },
  {
    id: 'inverter_number',
    label: 'Inverter Number',
    multiple: false,
    requiresOcr: true,
    description: 'Extracts inverter make, model, serial number, capacity, and DC/AC voltages for DISCOM Annexures.'
  },
  {
    id: 'installation_photo',
    label: 'Installation Photo',
    multiple: true,
    requiresOcr: true,
    description: 'Retained temporarily in this session for preview and extracts EXIF GPS / printed watermark latitude & longitude.'
  },
  {
    id: 'geo_tagged_photo',
    label: 'Geo-Tagged Photo',
    multiple: true,
    requiresOcr: true,
    description: 'Extracts latitude, longitude, date, and time from JPEG EXIF GPS tags and printed OCR watermarks.'
  },
  {
    id: 'net_meter',
    label: 'Net Meter Number',
    multiple: false,
    requiresOcr: true,
    description: 'Extracts bi-directional net meter manufacturer, serial number, phase, and current/voltage rating.'
  }
]);

export function getCategoryMeta(categoryId) {
  return DOCUMENT_CATEGORIES.find((c) => c.id === categoryId) || null;
}

/**
 * Parse OCR text (and optional EXIF metadata) for a single image inside a category.
 */
export function parseDocumentByCategory(categoryId, ocrText = '', ocrConfidence = 0, extra = {}) {
  switch (categoryId) {
    case 'electricity_bill':
      return parseElectricityBill(ocrText, ocrConfidence);
    case 'aadhaar':
      return parseAadhaarCard(ocrText, ocrConfidence);
    case 'pan':
      return parsePanCard(ocrText, ocrConfidence);
    case 'feasibility':
      return parseFeasibility(ocrText, ocrConfidence);
    case 'feasibility_report':
      return parseFeasibilityReport(ocrText, ocrConfidence);
    case 'dcr_numbers':
      return parseDcrDocument(ocrText, ocrConfidence);
    case 'inverter_number':
      return parseInverterNameplate(ocrText, ocrConfidence);
    case 'geo_tagged_photo':
      return parseGeoTaggedPhoto(ocrText, ocrConfidence, extra.exifMetadata || null);
    case 'net_meter':
      return parseNetMeter(ocrText, ocrConfidence);
    case 'installation_photo':
      return parseGeoTaggedPhoto(ocrText, ocrConfidence, extra.exifMetadata || null, {
        categoryId: 'installation_photo',
        documentLabel: 'Installation Photo'
      });
    default:
      return {
        categoryId,
        documentLabel: categoryId,
        ocrConfidence,
        fields: {},
        warnings: []
      };
  }
}

/**
 * Merge multiple parsed results within the same multi-image category
 * (e.g., Aadhaar Front + Back, multiple DCR module photos, multiple Geo-Tagged photos).
 */
export function aggregateCategoryExtractions(categoryId, perImageResults = []) {
  if (!Array.isArray(perImageResults) || perImageResults.length === 0) {
    return null;
  }

  if (perImageResults.length === 1 && categoryId !== 'dcr_numbers') {
    return perImageResults[0];
  }

  const meta = getCategoryMeta(categoryId);
  const combinedFields = {};
  const warnings = [];
  const seenWarnings = new Set();
  const rawDetectedLines = [];
  const allPanelSerials = [];
  let maxConfidence = 0;

  for (const res of perImageResults) {
    if (!res) continue;
    if (Number.isFinite(res.ocrConfidence)) {
      maxConfidence = Math.max(maxConfidence, res.ocrConfidence);
    }
    if (Array.isArray(res.rawDetectedLines)) {
      rawDetectedLines.push(...res.rawDetectedLines);
    }
    if (Array.isArray(res.warnings)) {
      for (const w of res.warnings) {
        const key = `${w?.status}:${w?.reason}`;
        if (!seenWarnings.has(key)) {
          seenWarnings.add(key);
          warnings.push(w);
        }
      }
    }
    for (const [key, fieldObj] of Object.entries(res.fields || {})) {
      if (key === 'panelSerials' && Array.isArray(fieldObj.value)) {
        allPanelSerials.push(...fieldObj.value);
        continue;
      }
      if (!combinedFields[key] || (fieldObj.validation?.valid && !combinedFields[key].validation?.valid)) {
        combinedFields[key] = { ...fieldObj };
      }
    }
  }

  if (categoryId === 'dcr_numbers' && allPanelSerials.length > 0) {
    const { uniqueSerials, duplicateSerials } = dedupePanelSerials(allPanelSerials);
    const avgConf = Math.round(
      perImageResults.reduce((acc, r) => acc + (Number(r?.ocrConfidence) || 0), 0) / perImageResults.length
    );
    combinedFields.panelSerials = {
      value: uniqueSerials,
      confidence: avgConf || maxConfidence,
      validation: perImageResults.find((r) => r?.fields?.panelSerials)?.fields?.panelSerials?.validation || {
        valid: true,
        status: 'valid',
        reason: ''
      },
      duplicateSerials
    };
    combinedFields.panelsCount = {
      value: String(uniqueSerials.length),
      confidence: avgConf || maxConfidence,
      validation: { valid: true, status: 'valid', reason: '' }
    };
    if (duplicateSerials.length > 0) {
      warnings.push({
        valid: false,
        status: 'uncertain',
        reason: `Duplicates removed (${duplicateSerials.length}): ${duplicateSerials.join(', ')}`
      });
    }
  }

  return {
    categoryId,
    documentLabel: meta?.label || categoryId,
    ocrConfidence: maxConfidence,
    fields: combinedFields,
    rawDetectedLines: Object.keys(combinedFields).length <= 1 ? rawDetectedLines.slice(0, 16) : [],
    warnings,
    sourceImageCount: perImageResults.length
  };
}

export { extractExifGeoMetadata, dedupePanelSerials };
