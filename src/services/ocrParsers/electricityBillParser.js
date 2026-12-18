/**
 * Electricity Bill Parser (Brick 2.2)
 * Supports Andhra Pradesh (APEPDCL, APSPDCL, APCPDCL) & Telangana (TGSPDCL, TSNPDCL)
 * electricity bill formats plus generic utility layouts.
 * Strictly separates USC Number from Service Connection (SC) Number and ignores billing amounts.
 */

import {
  cleanWhitespace,
  splitNormalizedLines,
  normalizeCustomerName,
  normalizeSerialToken,
  normalizeUscNumber,
  normalizePinCode,
  normalizeDistrict,
  normalizeState,
  normalizeConnectedLoad,
  normalizePhase,
  normalizeCategory
} from './ocrNormalizer.js';
import {
  validateCustomerName,
  validateUscNumber,
  validateNonEmptyText,
  validatePinCode,
  validateConnectedLoad,
  validatePhase,
  validateCategory,
  validateSerialNumber,
  combineFieldValidation,
  makeValidation
} from './ocrValidator.js';

const DISCOM_STATE_HINTS = [
  { regex: /\b(?:APEPDCL|APSPDCL|APCPDCL|EPDCL|SPDCL\s*\(AP\)|ANDHRA\s+PRADESH)\b/i, state: 'ANDHRA PRADESH' },
  { regex: /\b(?:TSNPDCL|TGSPDCL|TSSPDCL|TSCPDCL|NPDCL|TELANGANA)\b/i, state: 'TELANGANA' }
];

function extractByLabels(lines, regexList) {
  for (const rx of regexList) {
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(rx);
      if (m && m[1]) {
        const val = cleanWhitespace(m[1]);
        if (val) return { value: val, lineIndex: i };
      }
    }
  }
  return { value: '', lineIndex: -1 };
}

export function parseElectricityBill(rawText = '', ocrConfidence = 0) {
  const lines = splitNormalizedLines(rawText);
  const fullText = lines.join('\n');

  // 1. USC Number vs SC Number (NEVER mix USC and SC!)
  const uscMatch = extractByLabels(lines, [
    /(?:U\.?S\.?C\.?\s*(?:NO|NUM|NUMBER)?|U\.?K\.?S\.?C\.?\s*(?:NO|NUM|NUMBER)?|UNIQUE\s*SERVICE\s*(?:NO|NUMBER)|UNIQUE\s*CONSUMER\s*(?:NO|NUMBER)|USCNO|UKSCNO|USC|UKSC)\s*[:=\-]?\s*([A-Z0-9\-\/ ]{5,28})/i,
    /(?:CONSUMER\s*(?:ID|NO|NUMBER))\s*[:=\-]?\s*([A-Z0-9\-\/ ]{6,28})/i
  ]);

  let uscNumber = '';
  if (uscMatch.value) {
    const tokenMatch = uscMatch.value.match(/((?:TSNPDCL|TGSPDCL|TSSPDCL|TSCPDCL|APEPDCL|APSPDCL|APCPDCL)?[-\s]*[0-9A-Z][0-9A-Z\s\-]{5,22})/i);
    uscNumber = normalizeUscNumber(tokenMatch ? tokenMatch[1] : uscMatch.value);
  }

  // Strictly match SC No where NOT preceded by U (USC)
  let scNumber = '';
  for (const line of lines) {
    const scMatch = line.match(/(?<![A-Z])(?:S\.?\s*C\.?\s*(?:NO|NUM|NUMBER)?|SERVICE\s*(?:CONN(?:ECTION)?\.?\s*)?(?:NO|NUMBER))\s*[:=\-]?\s*([A-Z0-9\-\/ ]{5,24})/i);
    if (scMatch && scMatch[1]) {
      const cand = normalizeSerialToken(scMatch[1].split(/\s{2,}|BILL|DATE|NAME/i)[0]);
      if (cand && cand !== uscNumber) {
        scNumber = cand;
        break;
      }
    }
  }

  // Fallback ONLY if no explicit USC label existed, never overwrite USC with SC
  if (!uscNumber) {
    const prefixCode = fullText.match(/\b((?:TSNPDCL|TGSPDCL|TSSPDCL|APEPDCL|APSPDCL|APCPDCL)[-\s]?\d{6,14})\b/i);
    if (prefixCode) {
      uscNumber = normalizeUscNumber(prefixCode[1]);
    }
  }

  // 2. Customer Name
  const nameMatch = extractByLabels(lines, [
    /(?:CONSUMER\s*NAME|CUSTOMER\s*NAME|APPLICANT\s*NAME|NAME\s*OF\s*CONSUMER|M\/S)\s*[:=\-]?\s*(.+)/i,
    /^NAME\s*[:=\-]\s*(.+)/i
  ]);
  const customerName = normalizeCustomerName(
    nameMatch.value.replace(/\b(?:S\/O|W\/O|D\/O|C\/O|ADDR|ADDRESS|USC|SC\s*NO).*$/i, '')
  );

  // 3. Installation / Service Address (supporting multiline continuation until Dist/PIN/Load/Cat)
  let rawAddr = '';
  const addrMatch = extractByLabels(lines, [
    /(?:INSTALLATION\s*ADDRESS|SERVICE\s*ADDRESS|SITE\s*ADDRESS|ADDRESS|ADDR|H\.?\s*NO)\s*[:=\-]?\s*(.+)/i
  ]);
  if (addrMatch.lineIndex >= 0) {
    const parts = [addrMatch.value];
    for (let j = addrMatch.lineIndex + 1; j < Math.min(lines.length, addrMatch.lineIndex + 3); j++) {
      const nextLine = lines[j];
      if (/^(?:CONNECTED|LOAD|CONTRACTED|CATEGORY|CAT|PHASE|METER|POLE|BILL|AMOUNT|DUE|TOTAL|USC|SC\s*NO)/i.test(nextLine)) {
        break;
      }
      parts.push(nextLine);
    }
    rawAddr = cleanWhitespace(parts.join(', '));
  }

  // 4. PIN Code, District, State
  const pinMatch = extractByLabels(lines, [/(?:PIN\s*(?:CODE)?|PINCODE)\s*[:=\-]?\s*(\d{3}\s?\d{3})/i]);
  const pinCode = normalizePinCode(pinMatch.value || rawAddr || fullText);

  const distMatch = extractByLabels(lines, [/\b(?:DISTRICT|DIST\.?)\b\s*[:=\-]?\s*([A-Za-z\s\-()]{3,35})/i]);
  let district = normalizeDistrict(distMatch.value);
  if (!district && rawAddr) {
    district = normalizeDistrict(rawAddr);
  }

  const stateMatch = extractByLabels(lines, [/(?:STATE)\s*[:=\-]?\s*([A-Za-z\s.]{2,25})/i]);
  let state = normalizeState(stateMatch.value);
  if (!state && rawAddr) {
    state = normalizeState(rawAddr);
  }
  if (!state) {
    const discomHint = DISCOM_STATE_HINTS.find((h) => h.regex.test(fullText));
    if (discomHint) state = discomHint.state;
  }

  // 5. Connected / Contracted Load (Sanctioned Load)
  const loadMatch = extractByLabels(lines, [
    /(?:CONNECTED\s*LOAD|SANCTIONED\s*LOAD|CONTRACTED\s*LOAD|CMD|LOAD)\s*[:=\-]?\s*([0-9]+(?:\.[0-9]+)?\s*(?:KW|KVA|HP|W)?)/i
  ]);
  const connectedLoad = normalizeConnectedLoad(loadMatch.value);

  // 6. Phase
  const phaseMatch = extractByLabels(lines, [
    /(?:SUPPLY\s*TYPE|CONNECTION\s*PHASE|PHASE|PH)\s*[:=\-]?\s*(.+)/i
  ]);
  let phase = normalizePhase(phaseMatch.value);
  if (!phase) {
    const directPhase = fullText.match(/\b((?:SINGLE|THREE|1|3)[-\s]*PHASE(?:\s*\(?230V|415V\)?)?)\b/i);
    if (directPhase) phase = normalizePhase(directPhase[1]);
  }

  // 7. Category (Tariff Category — ignoring payment/subsidy lines!)
  const catMatch = extractByLabels(lines, [
    /(?:TARIFF\s*CATEGORY|SUPPLY\s*CATEGORY|CATEGORY|CAT(?:EGORY)?\s*(?:CODE)?)\s*[:=\-]?\s*([A-Za-z0-9\-\s\/()]{2,40})/i
  ]);
  let category = normalizeCategory(catMatch.value);
  if (!category) {
    const catCode = fullText.match(/\b(LT[-\s]?(?:I|II|III|1|2|3)(?:\([A-Z]\))?|DOMESTIC|COMMERCIAL|INDUSTRIAL)\b/i);
    if (catCode) category = normalizeCategory(catCode[1]);
  }

  // 8. Existing Meter Serial Number (strictly OLD/Existing meter, NOT net meter)
  const meterMatch = extractByLabels(lines, [
    /(?:EXISTING\s*METER\s*(?:NO|NUM|NUMBER|S\.?\s*NO)?|OLD\s*METER\s*(?:NO|NUMBER)|METER\s*(?:SL\.?|S\.?|SERIAL)?\s*(?:NO|NUM|NUMBER))\s*[:=\-]?\s*([A-Z0-9\-\/ ]{5,24})/i
  ]);
  const existingMeterNumber = meterMatch.value
    ? normalizeSerialToken(meterMatch.value.split(/\s{2,}|MAKE|READING|KWH/i)[0])
    : '';

  // 9. Pole Number & Section
  const poleMatch = extractByLabels(lines, [
    /(?:POLE\s*(?:NO|NUM|NUMBER)|DTR\s*\/\s*POLE)\s*[:=\-]?\s*([A-Z0-9\-\/]{2,24})/i
  ]);
  const poleNumber = cleanWhitespace(poleMatch.value);

  const secMatch = extractByLabels(lines, [
    /(?:ERO\s*(?:NO\.?|NUM|NUMBER|CODE|NAME)?|SECTION\s*(?:NAME)?|SUB[-\s]?DIVISION|AREA\s*CODE)\s*[:=\-]?\s*([A-Za-z0-9\s\-\/]{2,40})/i
  ]);
  const distributionSection = cleanWhitespace(secMatch.value);

  const fields = {};
  if (customerName) {
    fields.customerName = {
      value: customerName,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateCustomerName(customerName))
    };
  }
  if (uscNumber) {
    fields.uscNumber = {
      value: uscNumber,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateUscNumber(uscNumber))
    };
  }
  if (scNumber) {
    fields.scNumber = {
      value: scNumber,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(scNumber, 5, 'SC Number')),
      unmapped: true
    };
  }
  if (rawAddr) {
    fields.installationAddress = {
      value: rawAddr,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(rawAddr, 6, 'Installation address'))
    };
  }
  if (district) {
    fields.district = {
      value: district,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(district, 3, 'District'))
    };
  }
  if (state) {
    fields.state = {
      value: state,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(state, 2, 'State'))
    };
  }
  if (pinCode) {
    fields.pinCode = {
      value: pinCode,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validatePinCode(pinCode))
    };
  }
  if (connectedLoad) {
    fields.connectedLoad = {
      value: connectedLoad,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateConnectedLoad(connectedLoad))
    };
  }
  if (phase) {
    fields.phase = {
      value: phase,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validatePhase(phase))
    };
  }
  if (category) {
    fields.category = {
      value: category,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateCategory(category))
    };
  }
  if (existingMeterNumber) {
    fields.existingMeterNumber = {
      value: existingMeterNumber,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateSerialNumber(existingMeterNumber, 'Existing meter number'))
    };
  }
  if (poleNumber) {
    fields.poleNumber = {
      value: poleNumber,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(poleNumber, 1, 'Pole number'))
    };
  }
  if (distributionSection) {
    fields.distributionSection = {
      value: distributionSection,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(distributionSection, 3, 'Section'))
    };
  }

  return {
    categoryId: 'electricity_bill',
    documentLabel: 'Electricity Bill',
    ocrConfidence,
    fields,
    warnings: Object.keys(fields).length === 0
      ? [makeValidation('uncertain', 'No clear Electricity Bill fields recognized. Try cropping or adjusting contrast.')]
      : []
  };
}
