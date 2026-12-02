/**
 * PAN Card Parser (Brick 2.2)
 * Extracts ONLY customerName for identity verification.
 * Strictly discards the 10-character PAN identifier and DOB (privacy protection).
 */

import {
  splitNormalizedLines,
  scrubSensitiveIds,
  normalizeCustomerName
} from './ocrNormalizer.js';
import {
  validateCustomerName,
  combineFieldValidation,
  makeValidation
} from './ocrValidator.js';

const PAN_NOISE_RX = /(?:INCOME\s*TAX|DEPARTMENT|GOVT\.?\s*OF\s*INDIA|GOVERNMENT\s*OF\s*INDIA|PERMANENT\s*ACCOUNT|ACCOUNT\s*NUMBER|SIGNATURE|FATHER|DOB|DATE\s*OF\s*BIRTH|REDACTED)/i;

export function parsePanCard(rawText = '', ocrConfidence = 0) {
  const scrubbed = scrubSensitiveIds(rawText);
  const lines = splitNormalizedLines(scrubbed);

  let customerName = '';

  for (const line of lines) {
    const labeled = line.match(/^(?:NAME|CARD\s*HOLDER)\s*[:=\-]\s*(.+)/i);
    if (labeled && labeled[1] && !PAN_NOISE_RX.test(labeled[1])) {
      customerName = normalizeCustomerName(labeled[1]);
      if (customerName) break;
    }
  }

  if (!customerName) {
    // Fallback: first clean uppercase/title name line excluding tax headers
    for (const line of lines) {
      if (PAN_NOISE_RX.test(line)) continue;
      if (/\d/.test(line)) continue;
      const letters = line.replace(/[^A-Za-z.\s]/g, '').trim();
      if (letters.length >= 4 && letters.split(/\s+/).length <= 5) {
        customerName = normalizeCustomerName(letters);
        if (customerName) break;
      }
    }
  }

  const fields = {};
  if (customerName) {
    fields.customerName = {
      value: customerName,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateCustomerName(customerName)),
      note: 'Identity verification from PAN card (PAN number discarded)'
    };
  }

  return {
    categoryId: 'pan',
    documentLabel: 'PAN Card',
    ocrConfidence,
    fields,
    warnings: Object.keys(fields).length === 0
      ? [makeValidation('uncertain', 'Customer name not detected clearly on PAN card.')]
      : []
  };
}
