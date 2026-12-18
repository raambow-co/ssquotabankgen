/**
 * Feasibility Document Parser (Brick 2.2)
 * Extracts application/registration numbers, consumer number, customer name,
 * approved feasibility capacity (kept separate from proposed plant capacity),
 * approval date, feasibility status, and DISCOM section details.
 * If format is unfamiliar, returns safe scrubbed lines for manual review without inventing values.
 */

import {
  cleanWhitespace,
  splitNormalizedLines,
  scrubSensitiveIds,
  normalizeCustomerName,
  normalizeSerialToken,
  normalizeUscNumber,
  normalizeConnectedLoad,
  normalizeDate,
  normalizePinCode,
  normalizeDistrict,
  normalizeState
} from './ocrNormalizer.js';
import {
  validateCustomerName,
  validateUscNumber,
  validatePinCode,
  validateConnectedLoad,
  validateNonEmptyText,
  combineFieldValidation,
  makeValidation
} from './ocrValidator.js';

function matchFirst(lines, regexList) {
  for (const rx of regexList) {
    for (const line of lines) {
      const m = line.match(rx);
      if (m && m[1]) {
        const cleaned = cleanWhitespace(m[1]);
        if (cleaned) return cleaned;
      }
    }
  }
  return '';
}

export function extractCommonFeasibility(rawText = '', ocrConfidence = 0, categoryId = 'feasibility', documentLabel = 'Feasibility') {
  const scrubbed = scrubSensitiveIds(rawText);
  const lines = splitNormalizedLines(scrubbed);
  const fullText = lines.join('\n');

  const appNoRaw = matchFirst(lines, [
    /(?:APPLICATION\s*(?:NO|NUM|NUMBER|ID)|APP\.?\s*NO|REG(?:ISTRATION)?\.?\s*(?:NO|NUM|NUMBER)|FEASIBILITY\s*(?:REF|NO|ID)|ACKNOWLEDGEMENT\s*NO)\s*[:=\-]?\s*([A-Z0-9\-\/]{5,30})/i
  ]);
  const applicationNo = appNoRaw ? normalizeSerialToken(appNoRaw) : '';

  const consRaw = matchFirst(lines, [
    /(?:U\.?S\.?C\.?\s*(?:NO|NUMBER)?|CONSUMER\s*(?:NO|NUMBER)|SERVICE\s*(?:NO|NUMBER))\s*[:=\-]?\s*([A-Z0-9\-\/]{5,24})/i
  ]);
  const consumerNo = consRaw ? normalizeUscNumber(consRaw) : '';

  const nameRaw = matchFirst(lines, [
    /(?:APPLICANT\s*NAME|CONSUMER\s*NAME|CUSTOMER\s*NAME|NAME)\s*[:=\-]?\s*(.+)/i
  ]);
  const customerName = normalizeCustomerName(nameRaw);

  const capRaw = matchFirst(lines, [
    /(?:APPROVED\s*CAPACITY|SANCTIONED\s*(?:SOLAR\s*)?CAPACITY|FEASIBLE\s*CAPACITY|PROPOSED\s*PV\s*CAPACITY|APPLIED\s*CAPACITY)\s*[:=\-]?\s*([0-9]+(?:\.[0-9]+)?\s*(?:KWP|KW|KVA)?)/i
  ]);
  const approvedCapacity = capRaw ? normalizeConnectedLoad(capRaw) : '';

  const dateRaw = matchFirst(lines, [
    /(?:FEASIBILITY\s*APPROVAL\s*DATE|DATE\s*OF\s*APPROVAL|APPROVAL\s*DATE|APPROVED\s*(?:ON|DATE)|FEASIBILITY\s*DATE|SANCTION\s*DATE|ISSUE\s*DATE|REG\.?\s*DATE)\s*[:=\-]?\s*(\d{1,4}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}|\d{1,2}[\/\-\.\s]+(?:JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Z]*[\/\-\.\s]+\d{2,4})/i,
    /\bDATE\s*[:=\-]?\s*(\d{1,4}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/i
  ]);
  const approvalDate = dateRaw ? normalizeDate(dateRaw) : '';

  const phoneMatch = fullText.match(/(?:MOBILE|WHATSAPP|PHONE|MOB\.?|CONTACT|TEL\.?)\s*(?:NO\.?|NUMBER)?\s*[:=\-]?\s*(?:\+?91[\s-]?)?([6-9]\d{9})\b/i)
    || fullText.match(/\b(?:\+?91[\s-]?)?([6-9]\d{9})\b/);
  const phone = phoneMatch ? phoneMatch[1] : '';

  const emailMatch = fullText.match(/\b([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/);
  const email = emailMatch ? emailMatch[1].toLowerCase() : '';

  const loadRaw = matchFirst(lines, [
    /(?:SANCTIONED\s*(?:CONNECTED\s*)?LOAD|CONNECTED\s*LOAD|CONTRACTED\s*LOAD|EXISTING\s*LOAD|CMD)\s*[:=\-]?\s*([0-9]+(?:\.[0-9]+)?\s*(?:KW|KVA|HP|W)?)/i
  ]);
  const connectedLoad = normalizeConnectedLoad(loadRaw || approvedCapacity);

  const pinMatch = fullText.match(/(?:PIN\s*(?:CODE)?|POSTAL\s*CODE)\s*[:=\-]?\s*([1-9]\d{5})\b/i);
  const pinCode = pinMatch ? pinMatch[1] : normalizePinCode(fullText);
  const district = normalizeDistrict(fullText);
  const state = normalizeState(fullText);

  let feasibilityStatus = matchFirst(lines, [
    /(?:FEASIBILITY\s*STATUS|APPLICATION\s*STATUS|STATUS)\s*[:=\-]?\s*([A-Za-z\s\-\/]{3,30})/i
  ]);
  if (!feasibilityStatus) {
    const statusHit = fullText.match(/\b(TECHNICAL\s+FEASIBLE|FEASIBLE|APPROVED|SANCTIONED|REJECTED|PENDING)\b/i);
    if (statusHit) feasibilityStatus = cleanWhitespace(statusHit[1]).toUpperCase();
  }

  const discomInfo = matchFirst(lines, [
    /(?:DISCOM|UTILITY|SECTION|DIVISION|SUB[-\s]?DIVISION|CIRCLE)\s*[:=\-]?\s*([A-Za-z0-9\s\-(),]{3,45})/i
  ]);

  const fields = {};
  if (applicationNo) {
    fields.applicationNo = {
      value: applicationNo,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(applicationNo, 4, 'Application No'))
    };
  }
  if (consumerNo) {
    fields.uscNumber = {
      value: consumerNo,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateUscNumber(consumerNo))
    };
  }
  if (customerName) {
    fields.customerName = {
      value: customerName,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateCustomerName(customerName))
    };
  }
  if (approvedCapacity) {
    fields.approvedCapacity = {
      value: approvedCapacity,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(approvedCapacity, 2, 'Approved capacity')),
      unmapped: true,
      note: 'Kept independent from Proposed System Capacity and Sanctioned Connected Load'
    };
  }
  if (approvalDate) {
    fields.approvalDate = {
      value: approvalDate,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(approvalDate, 6, 'Approval date'))
    };
  }
  if (phone) {
    fields.phone = {
      value: phone,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(phone, 10, 'Phone number'))
    };
  }
  if (email) {
    fields.email = {
      value: email,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(email, 5, 'Email'))
    };
  }
  if (connectedLoad) {
    fields.connectedLoad = {
      value: connectedLoad,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateConnectedLoad(connectedLoad))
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
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(state, 4, 'State'))
    };
  }
  if (pinCode) {
    fields.pinCode = {
      value: pinCode,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validatePinCode(pinCode))
    };
  }
  if (feasibilityStatus) {
    fields.feasibilityStatus = {
      value: feasibilityStatus,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(feasibilityStatus, 3, 'Feasibility status')),
      unmapped: true
    };
  }
  if (discomInfo) {
    fields.distributionSection = {
      value: discomInfo,
      confidence: ocrConfidence,
      validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(discomInfo, 3, 'DISCOM info'))
    };
  }

  const detectedLines = lines.slice(0, 12);

  return {
    categoryId,
    documentLabel,
    ocrConfidence,
    fields,
    rawDetectedLines: Object.keys(fields).length <= 1 ? detectedLines : [],
    warnings: Object.keys(fields).length === 0
      ? [makeValidation('uncertain', 'Unfamiliar feasibility layout — review detected lines manually below.')]
      : []
  };
}

export function parseFeasibility(rawText = '', ocrConfidence = 0) {
  return extractCommonFeasibility(rawText, ocrConfidence, 'feasibility', 'Feasibility');
}
