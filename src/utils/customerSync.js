/**
 * Customer Data Synchronization & Manual Override Preservation Engine (Brick 1.7)
 * Synchronizes genuinely shared customer metadata between Master Quotation (customer.*, refNo)
 * and sub-documents (receipt, invoice, discom) without overwriting intentional manual overrides
 * or touching financial/technical fields.
 */

export const RECEIPT_CUSTOMER_FIELD_MAP = {
  customerName: (q) => q?.customer?.name || '',
  addressLine1: (q) => q?.customer?.addressLine1 || q?.customer?.address || '',
  district: (q) => q?.customer?.district || '',
  state: (q) => q?.customer?.state || 'TELANGANA',
  pinCode: (q) => q?.customer?.pinCode || q?.customer?.pincode || '',
  mobile: (q) => q?.customer?.phone || q?.customer?.mobile || '',
  email: (q) => q?.customer?.email || '',
  consumerNo: (q) => q?.customer?.consumerNo || q?.refNo || ''
};

export const INVOICE_CUSTOMER_FIELD_MAP = {
  customerName: (q) => q?.customer?.name || '',
  addressLine1: (q) => q?.customer?.addressLine1 || q?.customer?.address || '',
  district: (q) => q?.customer?.district || '',
  state: (q) => q?.customer?.state || 'TELANGANA',
  pinCode: (q) => q?.customer?.pinCode || q?.customer?.pincode || '',
  mobile: (q) => q?.customer?.phone || q?.customer?.mobile || '',
  consumerNo: (q) => q?.customer?.consumerNo || q?.refNo || ''
};

export const DISCOM_CUSTOMER_FIELD_MAP = {
  applicantName: (q) => q?.customer?.name || '',
  uscNo: (q) => q?.customer?.consumerNo || q?.refNo || '',
  address: (q) => q?.customer?.addressLine1 || q?.customer?.address || '',
  mobile: (q) => q?.customer?.phone || q?.customer?.mobile || '',
  email: (q) => q?.customer?.email || '',
  district: (q) => q?.customer?.district || '',
  state: (q) => q?.customer?.state || 'TELANGANA',
  pinCode: (q) => q?.customer?.pinCode || q?.customer?.pincode || ''
};

/**
 * Resolve a single shared customer field when rendering a sub-document view.
 * - Preserves explicit _manualOverrides[field]
 * - Preserves legacy saved values when _manualOverrides map does not exist (never guesses)
 * - Inherits masterValue cleanly when field is not overridden
 */
export function resolveSyncedCustomerField(subDoc, field, masterValue, fallback = '') {
  if (!subDoc) {
    return (masterValue !== undefined && masterValue !== null && masterValue !== '')
      ? masterValue
      : fallback;
  }

  const hasOverrideMap = Boolean(subDoc._manualOverrides && typeof subDoc._manualOverrides === 'object');
  if (hasOverrideMap) {
    if (subDoc._manualOverrides[field]) {
      return subDoc[field] !== undefined ? subDoc[field] : fallback;
    }
    if (masterValue !== undefined && masterValue !== null && masterValue !== '') {
      return masterValue;
    }
    return subDoc[field] !== undefined ? subDoc[field] : fallback;
  }

  // Legacy compatibility: if subDoc has no override tracking and already holds a non-empty value, preserve it
  if (subDoc[field] !== undefined && subDoc[field] !== null && subDoc[field] !== '') {
    return subDoc[field];
  }

  return (masterValue !== undefined && masterValue !== null && masterValue !== '')
    ? masterValue
    : fallback;
}

/**
 * Synchronize inherited customer fields for one sub-document during a master save/update.
 * Only updates fields that are inherited (matching previous master value, blank, or marked non-overridden).
 * Financial/technical fields on the sub-document remain untouched.
 */
function syncSubDocument(prevQuote, nextQuote, subDocKey, fieldMap) {
  const existingSub = nextQuote?.[subDocKey];
  if (!existingSub || typeof existingSub !== 'object') {
    return existingSub;
  }

  const updatedSub = { ...existingSub };
  const hasOverrideMap = Boolean(existingSub._manualOverrides && typeof existingSub._manualOverrides === 'object');
  const overrides = hasOverrideMap ? existingSub._manualOverrides : {};

  for (const [subField, getMasterVal] of Object.entries(fieldMap)) {
    if (overrides[subField] === true) {
      // Explicit intentional override: preserve sub-document value
      continue;
    }

    const nextMasterVal = getMasterVal(nextQuote);
    const prevMasterVal = prevQuote ? getMasterVal(prevQuote) : undefined;
    const currentSubVal = existingSub[subField];

    if (hasOverrideMap) {
      // Override map exists and this field is NOT overridden -> inherit latest master value
      updatedSub[subField] = nextMasterVal;
    } else if (
      currentSubVal === undefined ||
      currentSubVal === null ||
      currentSubVal === '' ||
      (prevQuote && currentSubVal === prevMasterVal)
    ) {
      // Legacy object where current value was empty or identical to previous master value -> safe to inherit
      updatedSub[subField] = nextMasterVal;
    }
    // Otherwise: legacy ambiguity where subDoc differs from prevMasterVal without override tracking -> preserve
  }

  // Also refresh distributionSection in DISCOM if it wasn't manually overridden and matched previous district
  if (subDocKey === 'discom' && overrides.distributionSection !== true) {
    const prevDist = prevQuote?.customer?.district ? `${prevQuote.customer.district} Section` : '';
    const nextDist = nextQuote?.customer?.district ? `${nextQuote.customer.district} Section` : '';
    const currSec = existingSub.distributionSection;
    if (hasOverrideMap || !currSec || (prevQuote && currSec === prevDist)) {
      updatedSub.distributionSection = nextDist;
    }
  }

  return updatedSub;
}

/**
 * Propagate shared customer updates from Master Quotation into existing sub-documents
 * (`receipt`, `invoice`, `discom`) while preserving intentional manual overrides
 * and leaving financial/technical values untouched.
 */
export function syncMasterCustomerToSubDocuments(prevQuote, nextQuote) {
  if (!nextQuote) return nextQuote;

  const synced = { ...nextQuote };
  if (nextQuote.receipt) {
    synced.receipt = syncSubDocument(prevQuote, nextQuote, 'receipt', RECEIPT_CUSTOMER_FIELD_MAP);
  }
  if (nextQuote.invoice) {
    synced.invoice = syncSubDocument(prevQuote, nextQuote, 'invoice', INVOICE_CUSTOMER_FIELD_MAP);
  }
  if (nextQuote.discom) {
    synced.discom = syncSubDocument(prevQuote, nextQuote, 'discom', DISCOM_CUSTOMER_FIELD_MAP);
  }
  return synced;
}
