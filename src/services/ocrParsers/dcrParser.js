/**
 * DCR Numbers & Solar Module Label Parser (Brick 2.2)
 * Extracts manufacturer, module model, wattage, DCR reference numbers,
 * and deduplicated panel serial numbers across single or multiple photographs.
 * Collapses embedded OCR whitespace in serials without guessing ambiguous characters.
 */

import { cleanWhitespace, splitNormalizedLines, normalizeSerialToken } from './ocrNormalizer.js';
import {
  validateNonEmptyText,
  validateWattage,
  validateSerialList,
  validateSerialNumber,
  combineFieldValidation,
  makeValidation
} from './ocrValidator.js';

const KNOWN_PANEL_BRANDS = [
  { regex: /\bWAAREE\b/i, name: 'Waaree Energies' },
  { regex: /\b(?:ADANI|MUNDRA\s+SOLAR)\b/i, name: 'Adani Solar (Mundra)' },
  { regex: /\b(?:TATA\s*POWER\s*SOLAR|TP\s*SOLAR)\b/i, name: 'Tata Power Solar / TP Solar' },
  { regex: /\bVIKRAM\b/i, name: 'Vikram Solar' },
  { regex: /\bPREMIER\b/i, name: 'Premier Energies' },
  { regex: /\bGOLDI\b/i, name: 'Goldi Solar' },
  { regex: /\bEMMVEE\b/i, name: 'Emmvee Photovoltaic' },
  { regex: /\bRAYZON\b/i, name: 'Rayzon Solar' },
  { regex: /\bRENEWSYS\b/i, name: 'RenewSys India' },
  { regex: /\bSAATVIK\b/i, name: 'Saatvik Green Energy' }
];

const NON_SERIAL_TOKENS = new Set([
  'WAAREE', 'ADANI', 'SOLAR', 'MODULE', 'TOPCON', 'MONOPERC', 'SERIAL', 'NUMBER',
  'WATTAGE', 'POWER', 'MODEL', 'DCR', 'INDIA', 'MADE', 'CERTIFICATE', 'ENERGIES',
  'MAX', 'VOLTAGE', 'CURRENT', 'SYSTEM', 'TEST', 'CERTIFIED'
]);

/**
 * Extract likely serial tokens from raw text without fabricating or substituting glyphs.
 */
function extractSerialCandidatesFromText(lines, fullText) {
  const found = [];

  // 1. Explicit Serial labels
  for (const line of lines) {
    const m = line.match(/(?:S\.?\s*N\.?|S\/N|SL\.?\s*NO|SERIAL\s*(?:NO|NUM|NUMBER)?|MODULE\s*NO)\s*[:=\-]?\s*(.+)/i);
    if (m && m[1]) {
      // Handle comma/slash/multi-space separated serials on one line
      const segments = m[1].split(/[,;|]/);
      for (const seg of segments) {
        const collapsed = normalizeSerialToken(seg);
        if (collapsed.length >= 6 && /\d{4,}/.test(collapsed) && !NON_SERIAL_TOKENS.has(collapsed)) {
          found.push(collapsed);
        }
      }
    }
  }

  // 2. Barcode-style standalone alphanumeric lines (e.g., "WE 2026 0045182" or "WSM600-20260012")
  for (const line of lines) {
    const cleanedLine = cleanWhitespace(line.replace(/\(\s*\d{2,4}\s*Wp?\s*\)/gi, ''));
    if (/(?:DCR|MODEL|VOLT|DATE|CERT|PO\s*NO|PRINTED|HTTPS?:)/i.test(cleanedLine)) continue;
    // Match tokens separated by spaces where total digits >= 5 (typical PV module barcode text)
    if (/^[A-Z0-9\-\/ ]{8,34}$/i.test(cleanedLine)) {
      const collapsed = normalizeSerialToken(cleanedLine);
      const digitCount = (collapsed.match(/\d/g) || []).length;
      if (collapsed.length >= 8 && collapsed.length <= 28 && digitCount >= 5 && !NON_SERIAL_TOKENS.has(collapsed)) {
        found.push(collapsed);
      }
    }
  }

  // 3. Inline alphanumeric serial patterns across each line (never matching across newlines or ref headers)
  for (const line of lines) {
    const cleanedLine = cleanWhitespace(line.replace(/\(\s*\d{2,4}\s*Wp?\s*\)/gi, ''));
    if (/(?:DCR\s*REF|CERT(?:IFICATE)?\s*NO|MODEL|VOLT|DATE|PO\s*NO|PRINTED|HTTPS?:)/i.test(cleanedLine)) continue;
    const inlineMatches = cleanedLine.matchAll(/\b([A-Z]{1,6}[- ]?\d{4,}[A-Z0-9\- ]{0,12})\b/g);
    for (const m of inlineMatches) {
      const collapsed = normalizeSerialToken(m[1]);
      const digitCount = (collapsed.match(/\d/g) || []).length;
      if (collapsed.length >= 8 && collapsed.length <= 26 && digitCount >= 5 && !NON_SERIAL_TOKENS.has(collapsed)) {
        found.push(collapsed);
      }
    }
  }

  return found;
}

export function dedupePanelSerials(allSerials = []) {
  const uniqueSerials = [];
  const duplicateSerials = [];
  const seen = new Set();

  for (const raw of allSerials) {
    const stripped = String(raw || '').replace(/\s*\(\s*\d{2,4}\s*Wp?\s*\)/gi, '').trim();
    const token = normalizeSerialToken(stripped);
    if (!token) continue;
    if (seen.has(token)) {
      if (!duplicateSerials.includes(token)) {
        duplicateSerials.push(token);
      }
    } else {
      seen.add(token);
      uniqueSerials.push(token);
    }
  }

  return { uniqueSerials, duplicateSerials };
}

export function parseDcrDocument(rawText = '', ocrConfidence = 0) {
  const lines = splitNormalizedLines(rawText);
  const fullText = lines.join('\n');

  // 1. Manufacturer
  let moduleManufacturer = '';
  const known = KNOWN_PANEL_BRANDS.find((b) => b.regex.test(fullText));
  if (known) {
    moduleManufacturer = known.name;
  } else {
    for (const line of lines) {
      const m = line.match(/(?:MANUFACTURER|MAKE|BRAND|MFR)\s*[:=\-]?\s*([A-Za-z0-9\s.&\-()]{2,45})/i);
      if (m && m[1]) {
        moduleManufacturer = cleanWhitespace(m[1]);
        break;
      }
    }
  }

  // 2. Module Model
  let moduleModel = '';
  for (const line of lines) {
    const m = line.match(/(?:MODEL\s*(?:NO|NAME|NUMBER)?|TYPE)\s*[:=\-]?\s*([A-Z0-9\-\/ ]{3,35})/i);
    if (m && m[1]) {
      moduleModel = cleanWhitespace(m[1]);
      break;
    }
  }

  // 3. Wattage
  let moduleWattage = '';
  const wattMatch = fullText.match(/\b(\d{3})\s*(?:WP|WATT|WATTS|W)\b/i);
  if (wattMatch && Number(wattMatch[1]) >= 100 && Number(wattMatch[1]) <= 1000) {
    moduleWattage = `${wattMatch[1]} Wp`;
  }

  // 4. DCR Reference Number
  let dcrReferenceNo = '';
  for (const line of lines) {
    const m = line.match(/(?:DCR\s*(?:REF(?:ERENCE)?|CERT(?:IFICATE)?|NO|ID)|CERTIFICATE\s*(?:NO|ID))\s*[:=\-]?\s*([A-Z0-9\-\/]{4,30})/i);
    if (m && m[1]) {
      dcrReferenceNo = normalizeSerialToken(m[1]);
      break;
    }
  }

  // 5. Panel Serial Numbers + Duplicate Detection
  const normModel = normalizeSerialToken(moduleModel);
  const rawSerials = extractSerialCandidatesFromText(lines, fullText).filter(
    (tok) =>
      tok !== dcrReferenceNo &&
      !(dcrReferenceNo && dcrReferenceNo.includes(tok)) &&
      tok !== normModel &&
      !(normModel && normModel.includes(tok))
  );
  const { uniqueSerials, duplicateSerials } = dedupePanelSerials(rawSerials);

  // 6. Number of Modules (explicit count or deduplicated serials count)
  let panelsCount = '';
  for (const line of lines) {
    const cntMatch = line.match(/(?:NO\.?\s*OF\s*(?:MODULES|PANELS)|TOTAL\s*(?:MODULES|PANELS)|MODULE\s*COUNT|QTY|QUANTITY)\s*[:=\-]?\s*(\d{1,3})\b/i);
    if (cntMatch && Number(cntMatch[1]) > 0) {
      panelsCount = String(Number(cntMatch[1]));
      break;
    }
  }
  if (!panelsCount && uniqueSerials.length > 0) {
    panelsCount = String(uniqueSerials.length);
  }

  const fields = {};
  if (moduleManufacturer) {
    fields.moduleManufacturer = {
      value: moduleManufacturer,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(moduleManufacturer, 2, 'Module manufacturer'))
    };
  }
  if (moduleModel) {
    fields.moduleModel = {
      value: moduleModel,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(moduleModel, 2, 'Module model')),
      unmapped: true
    };
  }
  if (moduleWattage) {
    fields.moduleWattage = {
      value: moduleWattage,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateWattage(moduleWattage))
    };
  }
  if (uniqueSerials.length > 0) {
    fields.panelSerials = {
      value: uniqueSerials,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateSerialList(uniqueSerials)),
      duplicateSerials
    };
  }
  if (panelsCount) {
    fields.panelsCount = {
      value: panelsCount,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(panelsCount, 1, 'No. of solar modules'))
    };
  }
  if (dcrReferenceNo) {
    fields.dcrReferenceNo = {
      value: dcrReferenceNo,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateSerialNumber(dcrReferenceNo, 'DCR reference')),
      unmapped: true
    };
  }

  return {
    categoryId: 'dcr_numbers',
    documentLabel: 'DCR Numbers',
    ocrConfidence,
    fields,
    duplicateSerials,
    warnings: uniqueSerials.length === 0
      ? [makeValidation('uncertain', 'No panel serial numbers detected. Ensure barcode/serial sticker is sharp and well lit.')]
      : (duplicateSerials.length > 0
          ? [makeValidation('uncertain', `Removed ${duplicateSerials.length} duplicate serial number(s): ${duplicateSerials.join(', ')}`)]
          : [])
  };
}
