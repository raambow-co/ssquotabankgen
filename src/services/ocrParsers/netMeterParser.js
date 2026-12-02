/**
 * Net Meter Nameplate Parser (Brick 2.2)
 * Extracts Manufacturer, Model Number, Meter Serial Number, Phase,
 * Voltage Rating, and Current Rating -> maps ONLY to DISCOM New Net Meter fields
 * (`discom.newMeter*`), never touching `oldMeterSerial`.
 */

import { cleanWhitespace, splitNormalizedLines, normalizeSerialToken, normalizePhase } from './ocrNormalizer.js';
import {
  validateNonEmptyText,
  validateSerialNumber,
  validatePhase,
  combineFieldValidation,
  makeValidation
} from './ocrValidator.js';

const KNOWN_METER_BRANDS = [
  { regex: /\bSECURE\b/i, name: 'Secure Meters Ltd' },
  { regex: /\bL\s*&\s*T\b|\bLARSEN\b/i, name: 'Larsen & Toubro (L&T)' },
  { regex: /\bGENUS\b/i, name: 'Genus Power' },
  { regex: /\bHPL\b/i, name: 'HPL Electric' },
  { regex: /\bAVON\b/i, name: 'Avon Meters' },
  { regex: /\bALLIED\b/i, name: 'Allied Engineering' },
  { regex: /\bSCHNEIDER\b/i, name: 'Schneider Electric' },
  { regex: /\bLANDIS\b/i, name: 'Landis+Gyr' }
];

export function parseNetMeter(rawText = '', ocrConfidence = 0) {
  const lines = splitNormalizedLines(rawText);
  const fullText = lines.join('\n');

  // 1. Manufacturer
  let manufacturer = '';
  const known = KNOWN_METER_BRANDS.find((b) => b.regex.test(fullText));
  if (known) {
    manufacturer = known.name;
  } else {
    for (const line of lines) {
      const m = line.match(/(?:MANUFACTURER|MAKE|BRAND)\s*[:=\-]?\s*([A-Za-z0-9\s.&\-()]{2,40})/i);
      if (m && m[1]) {
        manufacturer = cleanWhitespace(m[1]);
        break;
      }
    }
  }

  // 2. Model Number / Type
  let modelNumber = '';
  for (const line of lines) {
    const m = line.match(/(?:MODEL\s*(?:NO|NAME|NUMBER)?|TYPE)\s*[:=\-]?\s*([A-Z0-9\-\/ ]{3,30})/i);
    if (m && m[1]) {
      modelNumber = cleanWhitespace(m[1]);
      break;
    }
  }

  // 3. Meter Serial Number
  let meterSerialNumber = '';
  for (const line of lines) {
    const m = line.match(/(?:S\.?\s*N\.?O?|S\/N|SL\.?\s*NO|SERIAL\s*(?:NO|NUM|NUMBER)?|METER\s*(?:NO|NUMBER))\s*[:=\-]?\s*([A-Z0-9\-\/ ]{1,30})/i);
    if (m && m[1]) {
      meterSerialNumber = normalizeSerialToken(m[1]);
      if (meterSerialNumber.length >= 5) break;
    }
  }

  // 4. Phase, Voltage, Current Rating
  const phase = normalizePhase(fullText);

  let voltageRating = '';
  const voltMatch = fullText.match(/\b(\d{3}(?:\/\d{3})?\s*V)\b/i);
  if (voltMatch) voltageRating = cleanWhitespace(voltMatch[1].toUpperCase());

  let currentRating = '';
  const currMatch = fullText.match(/\b(\d{1,3}\s*[-–]\s*\d{1,3}\s*A)\b/i) || fullText.match(/\b(\d{1,3}\s*\(\d{1,3}\)\s*A)\b/i);
  if (currMatch) currentRating = cleanWhitespace(currMatch[1].toUpperCase());

  const newMeterCapacity = [currentRating, voltageRating].filter(Boolean).join(' / ');

  const fields = {};
  if (manufacturer) {
    fields.manufacturer = {
      value: manufacturer,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(manufacturer, 2, 'Net meter make'))
    };
  }
  if (modelNumber) {
    fields.modelNumber = {
      value: modelNumber,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(modelNumber, 2, 'Net meter model')),
      unmapped: true
    };
  }
  if (meterSerialNumber) {
    fields.meterSerialNumber = {
      value: meterSerialNumber,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateSerialNumber(meterSerialNumber, 'Net meter serial'))
    };
  }
  if (phase) {
    fields.phase = {
      value: phase,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validatePhase(phase))
    };
  }
  if (voltageRating) {
    fields.voltageRating = {
      value: voltageRating,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(voltageRating, 2, 'Voltage rating')),
      unmapped: true
    };
  }
  if (currentRating) {
    fields.currentRating = {
      value: currentRating,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(currentRating, 2, 'Current rating')),
      mappedCapacity: newMeterCapacity
    };
  } else if (newMeterCapacity) {
    fields.currentRating = {
      value: newMeterCapacity,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(newMeterCapacity, 2, 'Meter rating')),
      mappedCapacity: newMeterCapacity
    };
  }

  return {
    categoryId: 'net_meter',
    documentLabel: 'Net Meter Number',
    ocrConfidence,
    fields,
    warnings: Object.keys(fields).length === 0
      ? [makeValidation('uncertain', 'No net meter markings recognized. Focus closely on serial & rating plate.')]
      : []
  };
}
