/**
 * Inverter Nameplate Parser (Brick 2.2)
 * Extracts Manufacturer, Model Number, Serial Number, Rated Capacity,
 * Input Voltage, and Output Voltage -> mapped to existing DISCOM fields only.
 */

import { cleanWhitespace, splitNormalizedLines, normalizeSerialToken } from './ocrNormalizer.js';
import {
  validateNonEmptyText,
  validateSerialNumber,
  combineFieldValidation,
  makeValidation
} from './ocrValidator.js';

const KNOWN_INVERTER_BRANDS = [
  { regex: /\bSUNGROW\b/i, name: 'Sungrow' },
  { regex: /\bGROWATT\b/i, name: 'Growatt' },
  { regex: /\bPOLYCAB\b/i, name: 'Polycab Solar' },
  { regex: /\bHAVELLS\b/i, name: 'Havells Enviro' },
  { regex: /\bSOLIS\b/i, name: 'Solis' },
  { regex: /\bDEYE\b/i, name: 'Deye' },
  { regex: /\bLUMINOUS\b/i, name: 'Luminous' },
  { regex: /\bSOFAR\b/i, name: 'Sofar Solar' },
  { regex: /\bGOODWE\b/i, name: 'GoodWe' },
  { regex: /\bK[-\s]?STAR\b/i, name: 'KSTAR' }
];

function extractVoltage(lines, patternList) {
  for (const rx of patternList) {
    for (const line of lines) {
      const m = line.match(rx);
      if (m && m[1]) {
        const cleaned = cleanWhitespace(m[1]).replace(/\s+/g, ' ');
        if (cleaned) return /V/i.test(cleaned) ? cleaned : `${cleaned} V`;
      }
    }
  }
  return '';
}

export function parseInverterNameplate(rawText = '', ocrConfidence = 0) {
  const lines = splitNormalizedLines(rawText);
  const fullText = lines.join('\n');

  // 1. Manufacturer
  let manufacturer = '';
  const known = KNOWN_INVERTER_BRANDS.find((b) => b.regex.test(fullText));
  if (known) {
    manufacturer = known.name;
  } else {
    for (const line of lines) {
      const m = line.match(/(?:MANUFACTURER|MAKE|BRAND)\s*[:=\-]?\s*([A-Za-z0-9\s.&\-()]{2,45})/i);
      if (m && m[1]) {
        manufacturer = cleanWhitespace(m[1]);
        break;
      }
    }
  }

  // 2. Model Number
  let modelNumber = '';
  for (const line of lines) {
    const m = line.match(/(?:MODEL\s*(?:NO|NAME|NUMBER)?|PRODUCT\s*NAME)\s*[:=\-]?\s*([A-Z0-9\-\/ ]{3,32})/i);
    if (m && m[1]) {
      modelNumber = cleanWhitespace(m[1].split(/\s{2,}/)[0]);
      break;
    }
  }

  // 3. Serial Number (collapse embedded spaces from Tesseract like "SG2026 TEST00981")
  let serialNumber = '';
  for (const line of lines) {
    const m = line.match(/(?:S\.?\s*N\.?|S\/N|SL\.?\s*NO|SERIAL\s*(?:NO|NUM|NUMBER)?)\s*[:=\-]?\s*([A-Z0-9\-\/ ]{5,34})/i);
    if (m && m[1]) {
      serialNumber = normalizeSerialToken(m[1]);
      if (serialNumber.length >= 5) break;
    }
  }

  // 4. Rated Capacity
  let ratedCapacity = '';
  for (const line of lines) {
    const m = line.match(/(?:RATED\s*(?:AC\s*)?(?:OUTPUT\s*)?POWER|RATED\s*CAPACITY|AC\s*POWER|MAX\.?\s*OUTPUT\s*POWER)\s*[:=\-]?\s*([0-9]+(?:\.[0-9]+)?\s*(?:KW|KVA|W)?)/i);
    if (m && m[1]) {
      const numMatch = m[1].match(/([0-9]+(?:\.[0-9]+)?)\s*(KW|KVA|W)?/i);
      if (numMatch) {
        const val = parseFloat(numMatch[1]);
        const unit = (numMatch[2] || '').toUpperCase();
        if (unit === 'W' && val >= 500) {
          ratedCapacity = `${Number((val / 1000).toFixed(2))} kW (${Math.round(val)} W)`;
        } else {
          ratedCapacity = `${val} ${unit || 'kW'}`;
        }
        break;
      }
    }
  }

  // 5. Input & Output Voltages
  const inputVoltage = extractVoltage(lines, [
    /(?:MAX\.?\s*(?:DC\s*)?INPUT\s*VOLTAGE|DC\s*INPUT\s*VOLTAGE|MPPT\s*VOLTAGE\s*RANGE|VMAX\s*PV)\s*[:=\-]?\s*([0-9\-\~\s\.]{2,20}\s*V?(?:DC)?)/i
  ]);

  const outputVoltage = extractVoltage(lines, [
    /(?:NOMINAL\s*AC\s*VOLTAGE|RATED\s*(?:AC\s*)?OUTPUT\s*VOLTAGE|AC\s*OUTPUT\s*VOLTAGE|GRID\s*VOLTAGE)\s*[:=\-]?\s*([0-9\/\-\~\s\.]{2,20}\s*V?(?:AC)?)/i
  ]);

  const inverterMake = [manufacturer, modelNumber].filter(Boolean).join(' — ');

  const fields = {};
  if (inverterMake) {
    fields.inverterMake = {
      value: inverterMake,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(inverterMake, 2, 'Inverter make/model'))
    };
  }
  if (manufacturer) {
    fields.manufacturer = {
      value: manufacturer,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(manufacturer, 2, 'Inverter manufacturer')),
      unmapped: true
    };
  }
  if (modelNumber) {
    fields.modelNumber = {
      value: modelNumber,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(modelNumber, 2, 'Inverter model')),
      unmapped: true
    };
  }
  if (serialNumber) {
    fields.serialNumber = {
      value: serialNumber,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateSerialNumber(serialNumber, 'Inverter serial'))
    };
  }
  if (ratedCapacity) {
    fields.ratedCapacity = {
      value: ratedCapacity,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(ratedCapacity, 2, 'Rated inverter capacity')),
      note: 'Mapped only to DISCOM Inverter Capacity; Proposed Plant Capacity remains untouched'
    };
  }
  if (inputVoltage) {
    fields.inputVoltage = {
      value: inputVoltage,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(inputVoltage, 2, 'Input voltage'))
    };
  }
  if (outputVoltage) {
    fields.outputVoltage = {
      value: outputVoltage,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(outputVoltage, 2, 'Output voltage'))
    };
  }

  return {
    categoryId: 'inverter_number',
    documentLabel: 'Inverter Number',
    ocrConfidence,
    fields,
    warnings: Object.keys(fields).length === 0
      ? [makeValidation('uncertain', 'No inverter nameplate specs detected. Rotate or crop closer to nameplate.')]
      : []
  };
}
