/**
 * Aadhaar Card Parser — Front & Back (Brick 2.2)
 * Extracts ONLY supporting identity/address fields: customerName, address, district, state, pinCode.
 * Explicitly discards 12-digit Aadhaar UIDs, VIDs, and Dates of Birth (privacy guardrail).
 */

import {
  cleanWhitespace,
  splitNormalizedLines,
  scrubSensitiveIds,
  normalizeCustomerName,
  normalizePinCode,
  normalizeDistrict,
  normalizeState
} from './ocrNormalizer.js';
import {
  validateCustomerName,
  validateNonEmptyText,
  validatePinCode,
  combineFieldValidation,
  makeValidation
} from './ocrValidator.js';

const IGNORE_NAME_LINE_RX = /(?:GOVERNMENT\s*OF\s*INDIA|UNIQUE\s*IDENTIFICATION|AADHAAR|ENROLMENT|DOWNLOAD|VID|YEAR\s*OF\s*BIRTH|DOB|MALE|FEMALE|TRANSGENDER|ADDRESS|HELPLINE|WWW\.|UIDAI|S\/O|D\/O|W\/O|C\/O)/i;

export function parseAadhaarCard(rawText = '', ocrConfidence = 0) {
  // Scrub any 12-digit Aadhaar/VID/DOB immediately before parsing lines
  const scrubbed = scrubSensitiveIds(rawText);
  const lines = splitNormalizedLines(scrubbed);

  // 1. Customer Name (labeled first, or front-card name before DOB/Gender/Address marker)
  let customerName = '';
  for (const line of lines) {
    const labeled = line.match(/^(?:NAME|TO)\s*[:=\-]\s*(.+)/i);
    if (labeled && labeled[1] && !IGNORE_NAME_LINE_RX.test(labeled[1])) {
      customerName = normalizeCustomerName(labeled[1]);
      if (customerName) break;
    }
  }

  if (!customerName) {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (IGNORE_NAME_LINE_RX.test(line) || /\[REDACTED/i.test(line)) continue;
      const lettersOnly = line.replace(/[^A-Za-z\s.]/g, '').trim();
      if (lettersOnly.length >= 4 && /^[A-Za-z.\s]+$/.test(lettersOnly) && lettersOnly.split(/\s+/).length <= 5) {
        customerName = normalizeCustomerName(lettersOnly);
        if (customerName) break;
      }
    }
  }

  // 2. Residential Address (Back side or combined front+back OCR)
  let address = '';
  const addrStartIdx = lines.findIndex((l) => /\bADDRESS\b|\b(?:S\/O|W\/O|D\/O|C\/O)\b/i.test(l));
  if (addrStartIdx >= 0) {
    const collected = [];
    for (let j = addrStartIdx; j < Math.min(lines.length, addrStartIdx + 5); j++) {
      let part = lines[j]
        .replace(/^(?:ADDRESS|ADDR)\s*[:=\-]?\s*/i, '')
        .replace(/\[REDACTED[^\]]*\]/gi, '')
        .trim();
      if (!part) continue;
      if (/^(?:HELP|WWW\.|UIDAI|1947)/i.test(part)) break;
      collected.push(part);
    }
    address = cleanWhitespace(collected.join(', '));
  }

  // 3. PIN Code, District, State
  const fullScrubbed = lines.join('\n');
  const pinCode = normalizePinCode(address || fullScrubbed);

  let district = '';
  const distLabeled = fullScrubbed.match(/(?:DIST(?:RICT)?)\s*[:=\-]?\s*([A-Za-z\s\-()]{3,35})/i);
  if (distLabeled) district = normalizeDistrict(distLabeled[1]);
  if (!district && address) district = normalizeDistrict(address);

  let state = '';
  const stateLabeled = fullScrubbed.match(/(?:STATE)\s*[:=\-]?\s*([A-Za-z\s.]{2,25})/i);
  if (stateLabeled) state = normalizeState(stateLabeled[1]);
  if (!state) state = normalizeState(address || fullScrubbed);

  const fields = {};
  if (customerName) {
    fields.customerName = {
      value: customerName,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateCustomerName(customerName)),
      note: 'Supporting identity record (Aadhaar)'
    };
  }
  if (address) {
    fields.residentialAddress = {
      value: address,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(address, 6, 'Residential address')),
      note: 'Residential Aadhaar address (distinct from EB installation address unless confirmed)'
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

  return {
    categoryId: 'aadhaar',
    documentLabel: 'Aadhaar Card',
    ocrConfidence,
    fields,
    warnings: Object.keys(fields).length === 0
      ? [makeValidation('uncertain', 'Could not extract name/address cleanly from Aadhaar image.')]
      : []
  };
}
