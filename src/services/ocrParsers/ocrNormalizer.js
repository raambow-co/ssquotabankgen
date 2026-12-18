/**
 * OCR Text Normalization & Privacy Redaction Utilities (Brick 2.2)
 * Handles spacing cleanup, AP/Telangana geographic matching, phase/category mapping,
 * connected load normalization, and sensitive ID scrubbing (Aadhaar/PAN/DOB).
 */

import { TELANGANA_DISTRICTS, ANDHRA_DISTRICTS, STATES_LIST } from '../../data/defaultData.js';

const ALL_KNOWN_DISTRICTS = [...TELANGANA_DISTRICTS, ...ANDHRA_DISTRICTS];

const DISTRICT_ALIAS_MAP = {
  vizag: 'Visakhapatnam',
  visakhapatnam: 'Visakhapatnam',
  vishakhapatnam: 'Visakhapatnam',
  vijayawada: 'Vijayawada (NTR)',
  ntr: 'Vijayawada (NTR)',
  'ntr district': 'Vijayawada (NTR)',
  secunderabad: 'Hyderabad',
  hyd: 'Hyderabad',
  'ranga reddy': 'Rangareddy',
  medchal: 'Medchal-Malkajgiri',
  kothagudem: 'Bhadradri Kothagudem',
  sircilla: 'Rajanna Sircilla',
  warangal: 'Warangal Urban',
  hanumakonda: 'Warangal Urban',
  'east godavari': 'Rajahmundry',
  rajamahendravaram: 'Rajahmundry',
  kadapa: 'Kadapa',
  ysr: 'Kadapa',
  'ysr kadapa': 'Kadapa',
  ongole: 'Prakasam',
  nellore: 'Nellore',
  spsr: 'Nellore',
  eluru: 'Eluru',
  tirupathi: 'Tirupati',
  tirupati: 'Tirupati',
  ananthapur: 'Anantapur',
  anantapuramu: 'Anantapur'
};

const STATE_ALIAS_MAP = {
  ts: 'TELANGANA',
  tg: 'TELANGANA',
  telangana: 'TELANGANA',
  telengana: 'TELANGANA',
  ap: 'ANDHRA PRADESH',
  'a.p': 'ANDHRA PRADESH',
  andhra: 'ANDHRA PRADESH',
  'andhra pradesh': 'ANDHRA PRADESH',
  karnataka: 'KARNATAKA',
  ka: 'KARNATAKA',
  'tamil nadu': 'TAMIL NADU',
  tn: 'TAMIL NADU',
  maharashtra: 'MAHARASHTRA',
  mh: 'MAHARASHTRA',
  odisha: 'ODISHA',
  orissa: 'ODISHA',
  'madhya pradesh': 'MADHYA PRADESH',
  mp: 'MADHYA PRADESH'
};

export function cleanWhitespace(value = '') {
  return String(value || '')
    .replace(/\u00A0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\r?\n+/g, ' ')
    .trim();
}

export function splitNormalizedLines(rawText = '') {
  return String(rawText || '')
    .split(/\r?\n/)
    .map((line) => cleanWhitespace(line))
    .filter(Boolean);
}

/**
 * Strip Aadhaar numbers (12 digits), VID (16 digits), PANs, and DOBs before keeping any fallback text.
 */
export function scrubSensitiveIds(text = '') {
  return String(text || '')
    .replace(/\b[2-9]\d{3}[\s-]?\d{4}[\s-]?\d{4}(?:[\s-]?\d{4})?\b/g, '[REDACTED-ID]')
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, '[REDACTED-PAN]')
    .replace(/\b(?:DOB|D\.O\.B\.?|Date\s*of\s*Birth)\s*[:\-]?\s*\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}\b/gi, '[REDACTED-DOB]');
}

/**
 * Normalize person/customer names cleanly without inventing letters.
 */
const NON_PERSON_NAME_RX = /^(?:GOVERNMENT\s+OF\s+INDIA|UNIQUE\s+IDENTIFICATION(?:\s+AUTHORITY(?:\s+OF\s+INDIA)?)?|INCOME\s+TAX\s+DEPARTMENT|PERMANENT\s+ACCOUNT\s+NUMBER|TSNPDCL|TGSPDCL|TSSPDCL|TSCPDCL|APEPDCL|APSPDCL|APCPDCL|TELANGANA|ANDHRA\s+PRADESH|ELECTRICITY\s+BILL|FEASIBILITY(?:\s+REPORT)?|APPLICANT|CONSUMER|CUSTOMER|NAME|MALE|FEMALE|TRANSGENDER|N\/A|NA|NONE|NULL)$/i;

export function normalizeCustomerName(raw = '') {
  let cleaned = cleanWhitespace(raw)
    .replace(/^(?:(?:FULL\s+)?NAME\s*(?:OF\s+(?:THE\s+)?(?:APPLICANT|CONSUMER|CUSTOMER|OWNER|BENEFICIARY|HOLDER))?|(?:APPLICANT|CONSUMER|CUSTOMER|BENEFICIARY|HOLDER|OWNER)\s+NAME|(?:OF\s+)?(?:APPLICANT|CONSUMER|CUSTOMER|BENEFICIARY)|TO)\s*[:=\-]?\s*/i, '')
    .replace(/^(?:SHRI|SMT\.?|MR\.?|MRS\.?|MS\.?|SRI|KUM\.?|DR\.?|M\/S\.?)\s+/i, '')
    .replace(/\s*(?:S\/O|D\/O|W\/O|C\/O|SON\s+OF|DAUGHTER\s+OF|WIFE\s+OF|FATHER(?:'S)?\s+NAME|HUSBAND(?:'S)?\s+NAME|MOTHER(?:'S)?\s+NAME)\b.*$/i, '')
    .replace(/\s*(?:\bUSC\b|\bUKSC\b|\bSC\s*NO\b|\bMOBILE\b|\bPHONE\b|\bEMAIL\b|\bADDR(?:ESS)?\b|\bH\.?\s*NO\b|\bPLOT\b|\bDOB\b|\bYOB\b|\bGENDER\b|\bMALE\b|\bFEMALE\b)\b.*$/i, '')
    .replace(/[^A-Za-z.\s']/g, ' ')
    .replace(/\s*\.\s*/g, '. ')
    .replace(/\.{2,}/g, '.')
    .replace(/^[.\s']+|[.\s']+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned || cleaned.length < 2 || NON_PERSON_NAME_RX.test(cleaned)) return '';

  return cleaned
    .split(' ')
    .map((part) => (part.replace(/\./g, '').length <= 2 ? part.toUpperCase() : part[0].toUpperCase() + part.slice(1).toLowerCase()))
    .join(' ');
}

/**
 * Collapse spaces inside OCR-extracted serial/reference tokens without altering characters.
 */
export function normalizeSerialToken(raw = '') {
  return String(raw || '')
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/[^A-Z0-9\-\/_]/g, '')
    .trim();
}

/**
 * Normalize 6-digit Indian PIN code (handling common OCR O->0 inside strictly numeric PIN candidates).
 */
export function normalizePinCode(raw = '') {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  if (digits.length === 6 && /^[1-9]\d{5}$/.test(digits)) {
    return digits;
  }
  const match = String(raw || '').match(/\b([1-9]\d{2}\s?\d{3})\b/);
  if (match) {
    return match[1].replace(/\s+/g, '');
  }
  return '';
}

export function normalizeState(raw = '') {
  const cleaned = cleanWhitespace(raw).toLowerCase().replace(/[^a-z\s.]/g, '');
  if (!cleaned) return '';

  if (STATE_ALIAS_MAP[cleaned]) return STATE_ALIAS_MAP[cleaned];

  for (const state of STATES_LIST) {
    if (cleaned.includes(state.toLowerCase())) {
      return state;
    }
  }
  for (const [alias, canonical] of Object.entries(STATE_ALIAS_MAP)) {
    if (alias.length > 2 && cleaned.includes(alias)) {
      return canonical;
    }
  }
  return '';
}

export function normalizeDistrict(raw = '') {
  const cleaned = cleanWhitespace(raw).replace(/[^A-Za-z\s\-()]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  const lower = cleaned.toLowerCase();

  if (DISTRICT_ALIAS_MAP[lower]) return DISTRICT_ALIAS_MAP[lower];

  const exact = ALL_KNOWN_DISTRICTS.find((d) => d.toLowerCase() === lower);
  if (exact) return exact;

  const partial = ALL_KNOWN_DISTRICTS.find(
    (d) => lower.includes(d.toLowerCase()) || d.toLowerCase().includes(lower)
  );
  if (partial) return partial;

  for (const [alias, canonical] of Object.entries(DISTRICT_ALIAS_MAP)) {
    if (lower.includes(alias)) return canonical;
  }

  return cleaned
    .split(' ')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : ''))
    .join(' ');
}

export function normalizeConnectedLoad(raw = '') {
  const s = cleanWhitespace(raw);
  if (!s) return '';
  const match = s.match(/(\d+(?:\.\d+)?)\s*(KW|KVA|W|HP)?/i);
  if (!match) return '';
  const num = parseFloat(match[1]);
  if (!Number.isFinite(num)) return '';
  const unitRaw = (match[2] || 'kW').toUpperCase();
  if (unitRaw === 'W' && num >= 500) {
    const kw = Number((num / 1000).toFixed(2));
    return `${kw} kW`;
  }
  const unit = unitRaw === 'KVA' ? 'kVA' : unitRaw === 'HP' ? 'HP' : 'kW';
  return `${Number(num.toFixed(2))} ${unit}`;
}

export function normalizePhase(raw = '') {
  const lower = cleanWhitespace(raw).toLowerCase();
  if (!lower) return '';
  if (
    lower.includes('3') ||
    lower.includes('three') ||
    lower.includes('3-ph') ||
    lower.includes('3ph') ||
    lower.includes('415') ||
    lower.includes('400v') ||
    lower.includes('iii')
  ) {
    return 'Three Phase (3-Phase 415V)';
  }
  if (
    lower.includes('1') ||
    lower.includes('single') ||
    lower.includes('1-ph') ||
    lower.includes('1ph') ||
    lower.includes('230') ||
    lower.includes('240')
  ) {
    return 'Single Phase (1-Phase 230V)';
  }
  return '';
}

export function normalizeUscNumber(raw = '') {
  const s = cleanWhitespace(raw)
    .toUpperCase()
    .replace(/^(?:TSNPDCL|TGSPDCL|TSSPDCL|TSCPDCL|APEPDCL|APSPDCL|APCPDCL)[-\s:]*/i, '')
    .replace(/[\s]+/g, '')
    .replace(/[^A-Z0-9\-\/]/g, '');
  return s;
}

export function normalizeCategory(raw = '') {
  const lower = cleanWhitespace(raw).toLowerCase();
  if (!lower) return '';
  if (
    lower.includes('indus') ||
    lower.includes('lt-iii') ||
    lower.includes('lt-3') ||
    lower.includes('lt 3') ||
    lower.includes('ht-1') ||
    lower.includes('ht ')
  ) {
    return 'Industrial Category';
  }
  if (
    lower.includes('comm') ||
    lower.includes('non-dom') ||
    lower.includes('non dom') ||
    lower.includes('lt-ii') ||
    lower.includes('lt-2') ||
    lower.includes('lt 2') ||
    lower.includes('shop')
  ) {
    return 'Commercial Category';
  }
  if (
    lower.includes('dom') ||
    lower.includes('res') ||
    lower.includes('lt-i') ||
    lower.includes('lt-1') ||
    lower.includes('lt 1') ||
    lower.includes('cat-1') ||
    lower.includes('cat i')
  ) {
    return 'Domestic Category';
  }
  return '';
}

export function normalizeDate(raw = '') {
  const s = cleanWhitespace(raw);
  if (!s) return '';
  const match = s.match(/\b(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})\b/);
  if (match) {
    const d = match[1].padStart(2, '0');
    const m = match[2].padStart(2, '0');
    const y = match[3].length === 2 ? `20${match[3]}` : match[3];
    return `${d}-${m}-${y}`;
  }
  const monthNames = {
    jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
    jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12'
  };
  const named = s.match(/\b(\d{1,2})[\/\-\.\s]+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\/\-\.\s]+(\d{2,4})\b/i);
  if (named) {
    const d = named[1].padStart(2, '0');
    const m = monthNames[named[2].toLowerCase()];
    const y = named[3].length === 2 ? `20${named[3]}` : named[3];
    return `${d}-${m}-${y}`;
  }
  const iso = s.match(/\b(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})\b/);
  if (iso) {
    return `${iso[3].padStart(2, '0')}-${iso[2].padStart(2, '0')}-${iso[1]}`;
  }
  return s;
}

export function normalizeCoordinateString(value, axis = 'lat') {
  if (value === undefined || value === null || value === '') return '';
  const num = Number(value);
  if (!Number.isFinite(num)) return '';
  const abs = Math.abs(num).toFixed(6);
  if (axis === 'lat') {
    const dir = num >= 0 ? 'N' : 'S';
    return `${abs}° ${dir}`;
  }
  const dir = num >= 0 ? 'E' : 'W';
  return `${abs}° ${dir}`;
}
