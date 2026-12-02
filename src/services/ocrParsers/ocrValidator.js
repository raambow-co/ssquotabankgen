/**
 * Field-Level Validation Utilities for Extracted OCR Data (Brick 2.2)
 * Validates syntax/domain bounds cleanly and returns uniform validation badges.
 * OCR confidence alone never marks a field valid if structural validation fails.
 */

export function makeValidation(status, reason = '') {
  return {
    valid: status === 'valid',
    status, // 'valid' | 'uncertain' | 'invalid'
    reason
  };
}

export function validateNonEmptyText(val, minLen = 2, label = 'Value') {
  const s = String(val || '').trim();
  if (!s) return makeValidation('invalid', `${label} is missing.`);
  if (s.length < minLen) return makeValidation('uncertain', `${label} appears too short.`);
  return makeValidation('valid', '');
}

export function validateCustomerName(val) {
  const s = String(val || '').trim();
  if (!s) return makeValidation('invalid', 'Customer name missing.');
  if (s.length < 3 || !/[A-Za-z]{2,}/.test(s)) {
    return makeValidation('uncertain', 'Name looks incomplete or contains OCR noise.');
  }
  return makeValidation('valid', '');
}

export function validateUscNumber(val) {
  const s = String(val || '').trim().replace(/\s+/g, '');
  if (!s) return makeValidation('invalid', 'USC / Consumer number missing.');
  if (/^(?:TSNPDCL|TGSPDCL|TSSPDCL|TSCPDCL|APEPDCL|APSPDCL|APCPDCL)?-?[A-Z0-9]{6,18}$/i.test(s) && /\d{5,}/.test(s)) {
    return makeValidation('valid', '');
  }
  return makeValidation('uncertain', 'Check USC format (expected 6-18 alphanumeric/digit characters).');
}

export function validatePinCode(val) {
  const s = String(val || '').trim();
  if (!s) return makeValidation('invalid', 'PIN code missing.');
  if (/^[1-9]\d{5}$/.test(s)) {
    return makeValidation('valid', '');
  }
  return makeValidation('invalid', 'PIN code must be 6 digits.');
}

export function validateConnectedLoad(val) {
  const s = String(val || '').trim();
  if (!s) return makeValidation('invalid', 'Connected load missing.');
  const m = s.match(/(\d+(?:\.\d+)?)/);
  if (!m) return makeValidation('invalid', 'Numeric load not detected.');
  const kw = parseFloat(m[1]);
  if (!Number.isFinite(kw) || kw <= 0 || kw > 1000) {
    return makeValidation('uncertain', 'Check connected load value (expected 0.1–1000 kW).');
  }
  return makeValidation('valid', '');
}

export function validatePhase(val) {
  if (val === 'Single Phase (1-Phase 230V)' || val === 'Three Phase (3-Phase 415V)') {
    return makeValidation('valid', '');
  }
  return makeValidation(val ? 'uncertain' : 'invalid', 'Phase must be Single Phase or Three Phase.');
}

export function validateCategory(val) {
  if (val === 'Domestic Category' || val === 'Commercial Category' || val === 'Industrial Category') {
    return makeValidation('valid', '');
  }
  return makeValidation(val ? 'uncertain' : 'invalid', 'Unrecognized electricity category.');
}

export function validateSerialNumber(val, label = 'Serial number') {
  const s = String(val || '').trim();
  if (!s) return makeValidation('invalid', `${label} missing.`);
  if (s.length < 5 || s.length > 32) {
    return makeValidation('invalid', `${label} length (${s.length}) outside expected 5–32 chars.`);
  }
  if (!/^[A-Z0-9\-\/_]+$/i.test(s)) {
    return makeValidation('uncertain', `${label} contains unexpected symbols.`);
  }
  if (!/\d{3,}/.test(s)) {
    return makeValidation('uncertain', `${label} has fewer than 3 digits; verify against photo.`);
  }
  return makeValidation('valid', '');
}

export function validateSerialList(serials = []) {
  if (!Array.isArray(serials) || serials.length === 0) {
    return makeValidation('invalid', 'No module serial numbers detected.');
  }
  const invalidItems = serials.filter((s) => validateSerialNumber(s, 'Panel serial').status === 'invalid');
  if (invalidItems.length > 0) {
    return makeValidation('uncertain', `${invalidItems.length} serial(s) look invalid; review manually.`);
  }
  return makeValidation('valid', '');
}

export function validateCoordinate(val, axis = 'lat') {
  const s = String(val || '').trim();
  if (!s) return makeValidation('invalid', 'Coordinate missing.');
  const m = s.match(/-?\d+(?:\.\d+)?/);
  if (!m) return makeValidation('invalid', 'Numeric coordinate missing.');
  const num = Math.abs(parseFloat(m[0]));
  const max = axis === 'lat' ? 90 : 180;
  if (!Number.isFinite(num) || num > max) {
    return makeValidation('invalid', `Coordinate out of range (max ±${max}°).`);
  }
  // Sanity note for India bounds (not strict error, just helpful flag if totally outside 5..38N / 67..98E)
  if (axis === 'lat' && (num < 5 || num > 38)) {
    return makeValidation('uncertain', 'Latitude appears outside typical Indian coordinates (5°–38° N).');
  }
  if (axis === 'lon' && (num < 67 || num > 98)) {
    return makeValidation('uncertain', 'Longitude appears outside typical Indian coordinates (67°–98° E).');
  }
  return makeValidation('valid', '');
}

export function validateWattage(val) {
  const m = String(val || '').match(/(\d+(?:\.\d+)?)/);
  if (!m) return makeValidation('invalid', 'Module wattage missing.');
  const w = Number(m[1]);
  if (w < 100 || w > 1000) {
    return makeValidation('uncertain', 'Module wattage outside typical 100–1000 Wp range.');
  }
  return makeValidation('valid', '');
}

export function combineFieldValidation(ocrConfidence, structuralValidation) {
  if (!structuralValidation.valid) return structuralValidation;
  const conf = Number(ocrConfidence);
  if (Number.isFinite(conf) && conf < 65) {
    return makeValidation('uncertain', `Valid format, but low OCR clarity (${conf}%). Verify visually.`);
  }
  return structuralValidation;
}
