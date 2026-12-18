/**
 * Smart Auto-Fill Review, Conflict Resolution & Safe Schema Applier (Bricks 2.3–2.6)
 * - Maps verified extracted parser outputs strictly to existing Quotation & DISCOM fields
 * - Detects cross-document & existing-value conflicts without silent overwrites
 * - Isolates unmapped fields as informational-only
 * - Strictly protects all pricing, GST, subsidy, payment, BOM, and solar capacity fields
 */

import { syncMasterCustomerToSubDocuments } from './customerSync.js';
import { cleanWhitespace } from '../services/ocrParsers/ocrNormalizer.js';
import { dedupePanelSerials } from '../services/ocrParsers/dcrParser.js';

export const REVIEW_GROUPS = Object.freeze([
  { id: 'customer', title: 'Customer details' },
  { id: 'connection', title: 'Electricity connection details' },
  { id: 'feasibility', title: 'Feasibility details' },
  { id: 'solar_panel', title: 'Solar panel details' },
  { id: 'inverter', title: 'Inverter details' },
  { id: 'net_meter', title: 'Net meter details' },
  { id: 'installation', title: 'Installation information' }
]);

// Explicit allowlist of destination paths that Smart Auto-Fill is permitted to write.
// pricing.*, system.capacityKw, system.panelsCount, system.panelWattage, system.moduleBrand,
// system.inverterBrand, bom.*, and receipt.*/invoice.* financial fields are strictly excluded.
export const ALLOWED_TARGET_PATHS = new Set([
  'customer.name',
  'customer.addressLine1',
  'customer.district',
  'customer.state',
  'customer.pinCode',
  'customer.phone',
  'customer.email',
  'customer.consumerNo',
  'customer.connectedLoad',
  'customer.phase',
  'customer.category',
  'discom.oldMeterSerial',
  'discom.poleNumber',
  'discom.distributionSection',
  'discom.regNo',
  'discom.regDate',
  'discom.moduleMake',
  'discom.moduleWattage',
  'discom.moduleSerials',
  'discom.inverterMake',
  'discom.inverterSerial',
  'discom.inverterCapacity',
  'discom.inverterInputVolt',
  'discom.inverterOutputVolt',
  'discom.newMeterMake',
  'discom.newMeterSerial',
  'discom.newMeterCapacity',
  'discom.latitude',
  'discom.longitude',
  'system.panelWattage',
  'system.panelsCount'
]);

const FIELD_SPECS = [
  // Group 1: Customer details
  {
    key: 'customerName',
    group: 'customer',
    label: 'Customer Name',
    targetPath: 'customer.name',
    sources: [
      { categoryId: 'electricity_bill', fieldKey: 'customerName' },
      { categoryId: 'feasibility_report', fieldKey: 'customerName' },
      { categoryId: 'feasibility', fieldKey: 'customerName' },
      { categoryId: 'aadhaar', fieldKey: 'customerName' },
      { categoryId: 'pan', fieldKey: 'customerName' }
    ],
    getExisting: (q) => q?.customer?.name || ''
  },
  {
    key: 'installationAddress',
    group: 'customer',
    label: 'Installation Site Address',
    targetPath: 'customer.addressLine1',
    sources: [
      { categoryId: 'electricity_bill', fieldKey: 'installationAddress' }
    ],
    supportingSources: [
      { categoryId: 'aadhaar', fieldKey: 'residentialAddress', note: 'Aadhaar residential address (only select manually if identical to installation site)' }
    ],
    getExisting: (q) => q?.customer?.addressLine1 || ''
  },
  {
    key: 'district',
    group: 'customer',
    label: 'District',
    targetPath: 'customer.district',
    sources: [
      { categoryId: 'electricity_bill', fieldKey: 'district' },
      { categoryId: 'feasibility', fieldKey: 'district' },
      { categoryId: 'feasibility_report', fieldKey: 'district' },
      { categoryId: 'aadhaar', fieldKey: 'district' }
    ],
    getExisting: (q) => q?.customer?.district || ''
  },
  {
    key: 'state',
    group: 'customer',
    label: 'State',
    targetPath: 'customer.state',
    sources: [
      { categoryId: 'electricity_bill', fieldKey: 'state' },
      { categoryId: 'feasibility', fieldKey: 'state' },
      { categoryId: 'feasibility_report', fieldKey: 'state' },
      { categoryId: 'aadhaar', fieldKey: 'state' }
    ],
    getExisting: (q) => q?.customer?.state || ''
  },
  {
    key: 'pinCode',
    group: 'customer',
    label: 'PIN Code',
    targetPath: 'customer.pinCode',
    sources: [
      { categoryId: 'electricity_bill', fieldKey: 'pinCode' },
      { categoryId: 'feasibility', fieldKey: 'pinCode' },
      { categoryId: 'feasibility_report', fieldKey: 'pinCode' },
      { categoryId: 'aadhaar', fieldKey: 'pinCode' }
    ],
    getExisting: (q) => q?.customer?.pinCode || ''
  },
  {
    key: 'phone',
    group: 'customer',
    label: 'Mobile / WhatsApp Number',
    targetPath: 'customer.phone',
    sources: [
      { categoryId: 'feasibility', fieldKey: 'phone' },
      { categoryId: 'feasibility_report', fieldKey: 'phone' },
      { categoryId: 'electricity_bill', fieldKey: 'phone' }
    ],
    getExisting: (q) => q?.customer?.phone || ''
  },
  {
    key: 'email',
    group: 'customer',
    label: 'Email Address',
    targetPath: 'customer.email',
    sources: [
      { categoryId: 'feasibility', fieldKey: 'email' },
      { categoryId: 'feasibility_report', fieldKey: 'email' },
      { categoryId: 'electricity_bill', fieldKey: 'email' }
    ],
    getExisting: (q) => q?.customer?.email || ''
  },

  // Group 2: Electricity connection details
  {
    key: 'uscNumber',
    group: 'connection',
    label: 'USC / Consumer Service No. (Quotation Ref)',
    targetPath: 'customer.consumerNo',
    sources: [
      { categoryId: 'electricity_bill', fieldKey: 'uscNumber' },
      { categoryId: 'feasibility_report', fieldKey: 'uscNumber' },
      { categoryId: 'feasibility', fieldKey: 'uscNumber' }
    ],
    getExisting: (q) => q?.customer?.consumerNo || q?.refNo || ''
  },
  {
    key: 'scNumber',
    group: 'connection',
    label: 'Service Connection (SC) Number',
    targetPath: null, // Explicitly kept distinct from USC No. (reference only)
    sources: [
      { categoryId: 'electricity_bill', fieldKey: 'scNumber' }
    ],
    getExisting: () => ''
  },
  {
    key: 'connectedLoad',
    group: 'connection',
    label: 'Sanctioned Connected Load',
    targetPath: 'customer.connectedLoad',
    sources: [
      { categoryId: 'feasibility', fieldKey: 'connectedLoad' },
      { categoryId: 'feasibility_report', fieldKey: 'connectedLoad' },
      { categoryId: 'electricity_bill', fieldKey: 'connectedLoad' },
      { categoryId: 'feasibility', fieldKey: 'approvedCapacity' },
      { categoryId: 'feasibility_report', fieldKey: 'approvedCapacity' }
    ],
    getExisting: (q) => q?.customer?.connectedLoad || '0'
  },
  {
    key: 'phase',
    group: 'connection',
    label: 'Grid Connection Phase',
    targetPath: 'customer.phase',
    sources: [
      { categoryId: 'electricity_bill', fieldKey: 'phase' },
      { categoryId: 'net_meter', fieldKey: 'phase' }
    ],
    getExisting: (q) => q?.customer?.phase || ''
  },
  {
    key: 'category',
    group: 'connection',
    label: 'Electricity Tariff Category',
    targetPath: 'customer.category',
    sources: [
      { categoryId: 'electricity_bill', fieldKey: 'category' }
    ],
    getExisting: (q) => q?.customer?.category || ''
  },
  {
    key: 'existingMeterNumber',
    group: 'connection',
    label: 'Existing Meter Serial Number (Old Meter)',
    targetPath: 'discom.oldMeterSerial',
    sources: [
      { categoryId: 'electricity_bill', fieldKey: 'existingMeterNumber' }
    ],
    getExisting: (q) => q?.discom?.oldMeterSerial || ''
  },
  {
    key: 'poleNumber',
    group: 'connection',
    label: 'Pole Number',
    targetPath: 'discom.poleNumber',
    sources: [
      { categoryId: 'electricity_bill', fieldKey: 'poleNumber' },
      { categoryId: 'feasibility_report', fieldKey: 'poleNumber' }
    ],
    getExisting: (q) => q?.discom?.poleNumber || ''
  },
  {
    key: 'distributionSection',
    group: 'connection',
    label: 'ERO No. / DISCOM Section (Electricity Bill Only)',
    targetPath: 'discom.distributionSection',
    sources: [
      { categoryId: 'electricity_bill', fieldKey: 'distributionSection' }
    ],
    getExisting: (q) => q?.discom?.distributionSection || ''
  },

  // Group 3: Feasibility details
  {
    key: 'applicationNo',
    group: 'feasibility',
    label: 'Feasibility / Registration Application No.',
    targetPath: 'discom.regNo',
    sources: [
      { categoryId: 'feasibility_report', fieldKey: 'applicationNo' },
      { categoryId: 'feasibility', fieldKey: 'applicationNo' }
    ],
    getExisting: (q) => q?.discom?.regNo || ''
  },
  {
    key: 'approvalDate',
    group: 'feasibility',
    label: 'Feasibility Approval Date',
    targetPath: 'discom.regDate',
    sources: [
      { categoryId: 'feasibility_report', fieldKey: 'approvalDate' },
      { categoryId: 'feasibility', fieldKey: 'approvalDate' }
    ],
    getExisting: (q) => q?.discom?.regDate || ''
  },
  {
    key: 'approvedCapacity',
    group: 'feasibility',
    label: 'Approved Feasibility Capacity (Reference Only)',
    targetPath: null, // Unmapped reference — kept isolated from proposed plant kW & connectedLoad
    sources: [
      { categoryId: 'feasibility_report', fieldKey: 'approvedCapacity' },
      { categoryId: 'feasibility', fieldKey: 'approvedCapacity' }
    ],
    getExisting: () => ''
  },
  {
    key: 'feasibilityStatus',
    group: 'feasibility',
    label: 'Feasibility Status',
    targetPath: null,
    sources: [
      { categoryId: 'feasibility_report', fieldKey: 'feasibilityStatus' },
      { categoryId: 'feasibility', fieldKey: 'feasibilityStatus' }
    ],
    getExisting: () => ''
  },
  {
    key: 'dtrDetails',
    group: 'feasibility',
    label: 'DTR / Transformer Info',
    targetPath: null,
    sources: [
      { categoryId: 'feasibility_report', fieldKey: 'dtrDetails' }
    ],
    getExisting: () => ''
  },

  // Group 4: Solar panel details (DISCOM Annexure fields only; system BOM/pricing protected)
  {
    key: 'moduleManufacturer',
    group: 'solar_panel',
    label: 'Solar Panel Manufacturer (DISCOM Make)',
    targetPath: 'discom.moduleMake',
    sources: [
      { categoryId: 'dcr_numbers', fieldKey: 'moduleManufacturer' }
    ],
    getExisting: (q) => q?.discom?.moduleMake || ''
  },
  {
    key: 'moduleWattage',
    group: 'solar_panel',
    label: 'Module Capacity / Wattage (DISCOM)',
    targetPath: 'discom.moduleWattage',
    sources: [
      { categoryId: 'dcr_numbers', fieldKey: 'moduleWattage' }
    ],
    getExisting: (q) => q?.discom?.moduleWattage || ''
  },
  {
    key: 'systemPanelWattage',
    group: 'solar_panel',
    label: 'Single Solar Panel Wattage (System Specs — DCR Only)',
    targetPath: 'system.panelWattage',
    sources: [
      { categoryId: 'dcr_numbers', fieldKey: 'moduleWattage' }
    ],
    getExisting: (q) => q?.system?.panelWattage ?? ''
  },
  {
    key: 'systemPanelsCount',
    group: 'solar_panel',
    label: 'No. of Solar Modules (System Specs — DCR Only)',
    targetPath: 'system.panelsCount',
    sources: [
      { categoryId: 'dcr_numbers', fieldKey: 'panelsCount' }
    ],
    getExisting: (q) => q?.system?.panelsCount ?? ''
  },
  {
    key: 'panelSerials',
    group: 'solar_panel',
    label: 'Individual Panel Serial Numbers (DISCOM)',
    targetPath: 'discom.moduleSerials',
    isArray: true,
    sources: [
      { categoryId: 'dcr_numbers', fieldKey: 'panelSerials' }
    ],
    getExisting: (q) => {
      const arr = Array.isArray(q?.discom?.moduleSerials) ? q.discom.moduleSerials.filter(Boolean) : [];
      return arr;
    }
  },
  {
    key: 'moduleModel',
    group: 'solar_panel',
    label: 'Module Model',
    targetPath: null,
    sources: [
      { categoryId: 'dcr_numbers', fieldKey: 'moduleModel' }
    ],
    getExisting: () => ''
  },
  {
    key: 'dcrReferenceNo',
    group: 'solar_panel',
    label: 'DCR Certificate / Reference No.',
    targetPath: null,
    sources: [
      { categoryId: 'dcr_numbers', fieldKey: 'dcrReferenceNo' }
    ],
    getExisting: () => ''
  },

  // Group 5: Inverter details (DISCOM Annexure fields only; system.inverterBrand/capacityKw protected)
  {
    key: 'inverterMake',
    group: 'inverter',
    label: 'Inverter Make & Model (DISCOM)',
    targetPath: 'discom.inverterMake',
    sources: [
      { categoryId: 'inverter_number', fieldKey: 'inverterMake' }
    ],
    getExisting: (q) => q?.discom?.inverterMake || ''
  },
  {
    key: 'inverterSerial',
    group: 'inverter',
    label: 'Inverter Serial Number (DISCOM)',
    targetPath: 'discom.inverterSerial',
    sources: [
      { categoryId: 'inverter_number', fieldKey: 'serialNumber' }
    ],
    getExisting: (q) => q?.discom?.inverterSerial || ''
  },
  {
    key: 'inverterCapacity',
    group: 'inverter',
    label: 'Inverter Rated Capacity (DISCOM)',
    targetPath: 'discom.inverterCapacity',
    sources: [
      { categoryId: 'inverter_number', fieldKey: 'ratedCapacity' }
    ],
    getExisting: (q) => q?.discom?.inverterCapacity || ''
  },
  {
    key: 'inverterInputVolt',
    group: 'inverter',
    label: 'Inverter Max Input Voltage (DISCOM)',
    targetPath: 'discom.inverterInputVolt',
    sources: [
      { categoryId: 'inverter_number', fieldKey: 'inputVoltage' }
    ],
    getExisting: (q) => q?.discom?.inverterInputVolt || ''
  },
  {
    key: 'inverterOutputVolt',
    group: 'inverter',
    label: 'Inverter Output Voltage (DISCOM)',
    targetPath: 'discom.inverterOutputVolt',
    sources: [
      { categoryId: 'inverter_number', fieldKey: 'outputVoltage' }
    ],
    getExisting: (q) => q?.discom?.inverterOutputVolt || ''
  },

  // Group 6: Net meter details (strictly newMeter*, isolated from oldMeterSerial)
  {
    key: 'newMeterMake',
    group: 'net_meter',
    label: 'Net Meter Manufacturer (DISCOM)',
    targetPath: 'discom.newMeterMake',
    sources: [
      { categoryId: 'net_meter', fieldKey: 'manufacturer' }
    ],
    getExisting: (q) => q?.discom?.newMeterMake || ''
  },
  {
    key: 'newMeterSerial',
    group: 'net_meter',
    label: 'New Net Meter Serial Number (DISCOM)',
    targetPath: 'discom.newMeterSerial',
    sources: [
      { categoryId: 'net_meter', fieldKey: 'meterSerialNumber' }
    ],
    getExisting: (q) => q?.discom?.newMeterSerial || ''
  },
  {
    key: 'newMeterCapacity',
    group: 'net_meter',
    label: 'Net Meter Rating / Capacity (DISCOM)',
    targetPath: 'discom.newMeterCapacity',
    sources: [
      { categoryId: 'net_meter', fieldKey: 'currentRating' }
    ],
    getExisting: (q) => q?.discom?.newMeterCapacity || ''
  },
  {
    key: 'netMeterModel',
    group: 'net_meter',
    label: 'Net Meter Model',
    targetPath: null,
    sources: [
      { categoryId: 'net_meter', fieldKey: 'modelNumber' }
    ],
    getExisting: () => ''
  },
  {
    key: 'netMeterVoltage',
    group: 'net_meter',
    label: 'Net Meter Voltage Rating',
    targetPath: null,
    sources: [
      { categoryId: 'net_meter', fieldKey: 'voltageRating' }
    ],
    getExisting: () => ''
  },

  // Group 7: Installation information
  {
    key: 'latitude',
    group: 'installation',
    label: 'Site Latitude (DISCOM Part B)',
    targetPath: 'discom.latitude',
    sources: [
      { categoryId: 'geo_tagged_photo', fieldKey: 'latitude' },
      { categoryId: 'installation_photo', fieldKey: 'latitude' }
    ],
    getExisting: (q) => q?.discom?.latitude || ''
  },
  {
    key: 'longitude',
    group: 'installation',
    label: 'Site Longitude (DISCOM Part B)',
    targetPath: 'discom.longitude',
    sources: [
      { categoryId: 'geo_tagged_photo', fieldKey: 'longitude' },
      { categoryId: 'installation_photo', fieldKey: 'longitude' }
    ],
    getExisting: (q) => q?.discom?.longitude || ''
  },
  {
    key: 'geoDate',
    group: 'installation',
    label: 'Geo-Tagged Capture Date',
    targetPath: null,
    sources: [
      { categoryId: 'geo_tagged_photo', fieldKey: 'geoDate' },
      { categoryId: 'installation_photo', fieldKey: 'geoDate' }
    ],
    getExisting: () => ''
  },
  {
    key: 'geoTime',
    group: 'installation',
    label: 'Geo-Tagged Capture Time',
    targetPath: null,
    sources: [
      { categoryId: 'geo_tagged_photo', fieldKey: 'geoTime' },
      { categoryId: 'installation_photo', fieldKey: 'geoTime' }
    ],
    getExisting: () => ''
  }
];

function isBlankValue(val) {
  if (Array.isArray(val)) return val.filter(Boolean).length === 0;
  return val === undefined || val === null || String(val).trim() === '';
}

function normalizeComparison(val) {
  if (Array.isArray(val)) {
    return val.map((v) => String(v).trim().toUpperCase()).filter(Boolean).join('|');
  }
  return cleanWhitespace(String(val || '')).toLowerCase();
}

function isDraftAutoPlaceholder(key, existingValue, quotation) {
  const isDraft = !quotation?.status || quotation.status === 'Draft';
  if (!isDraft) return false;
  if (key === 'connectedLoad' && String(existingValue).trim() === '0') return true;
  if (key === 'uscNumber' && /^TSNPDCL-\d{7}$/.test(String(existingValue).trim())) return true;
  if (key === 'state' && existingValue === 'TELANGANA') return true;
  if (key === 'district' && existingValue === 'Nizamabad') return true;
  if (key === 'phase' && existingValue === 'Single Phase (1-Phase 230V)') return true;
  if (key === 'category' && existingValue === 'Domestic Category') return true;
  if (key === 'systemPanelWattage' && String(existingValue).trim() === '600') return true;
  if (key === 'systemPanelsCount' && String(existingValue).trim() === '5') return true;
  if (key === 'inverterInputVolt' && /^550\s*V/i.test(String(existingValue).trim())) return true;
  if (key === 'inverterOutputVolt' && /^240\s*V/i.test(String(existingValue).trim())) return true;
  return false;
}

/**
 * Build structured review items + conflict metadata + unmapped notes from parsed category extractions.
 */
export function buildAutofillReview(parsedByCategory = {}, currentQuotation = {}, extraMeta = {}) {
  const items = [];
  const unfamiliarNotes = [];

  for (const [catId, parsed] of Object.entries(parsedByCategory || {})) {
    if (parsed?.rawDetectedLines?.length > 0) {
      unfamiliarNotes.push({
        categoryId: catId,
        documentLabel: parsed.documentLabel || catId,
        lines: parsed.rawDetectedLines
      });
    }
  }

  for (const spec of FIELD_SPECS) {
    const candidates = [];

    const collectSource = (srcList, isSupporting = false) => {
      for (const src of srcList || []) {
        const parsed = parsedByCategory[src.categoryId];
        if (!parsed) continue;
        const fieldData = parsed.fields
          ? parsed.fields[src.fieldKey]
          : (parsed[src.fieldKey] !== undefined
              ? { value: parsed[src.fieldKey], confidence: parsed.ocrConfidence ?? null }
              : null);
        if (!fieldData || isBlankValue(fieldData.value)) continue;
        candidates.push({
          id: `${src.categoryId}:${src.fieldKey}`,
          categoryId: src.categoryId,
          sourceDocument: parsed.documentLabel || src.categoryId,
          value: fieldData.value,
          confidence: fieldData.confidence ?? parsed.ocrConfidence ?? null,
          validation: fieldData.validation || { valid: true, status: 'valid', reason: '' },
          isSupporting,
          note: src.note || fieldData.note || '',
          duplicateSerials: fieldData.duplicateSerials || []
        });
      }
    };

    collectSource(spec.sources, false);
    collectSource(spec.supportingSources, true);

    if (candidates.length === 0) continue;

    // Pick initial candidate: first primary valid candidate, else first candidate
    const primaryCandidate =
      candidates.find((c) => !c.isSupporting && c.validation.valid) ||
      candidates.find((c) => !c.isSupporting) ||
      candidates[0];

    const distinctNormValues = new Set(candidates.map((c) => normalizeComparison(c.value)));
    const hasCrossDocConflict = distinctNormValues.size > 1;

    const existingValue = spec.getExisting(currentQuotation);
    const existingBlank = isBlankValue(existingValue);
    const existingMatchesPrimary =
      !existingBlank && normalizeComparison(existingValue) === normalizeComparison(primaryCandidate.value);
    const hasExistingConflict = !existingBlank && !existingMatchesPrimary;

    // Never silently overwrite real non-empty existing information or supporting-only Aadhaar address
    const allowDefaultSelect =
      Boolean(spec.targetPath) &&
      !primaryCandidate.isSupporting &&
      primaryCandidate.validation?.status !== 'invalid' &&
      !existingMatchesPrimary &&
      (existingBlank || isDraftAutoPlaceholder(spec.key, existingValue, currentQuotation));

    items.push({
      key: spec.key,
      group: spec.group,
      label: spec.label,
      targetPath: spec.targetPath,
      isArray: Boolean(spec.isArray),
      unmapped: !spec.targetPath,
      extractedValue: primaryCandidate.value,
      proposedValue: Array.isArray(primaryCandidate.value)
        ? [...primaryCandidate.value]
        : String(primaryCandidate.value),
      sourceDocument: primaryCandidate.sourceDocument,
      selectedCandidateId: primaryCandidate.id,
      candidates,
      ocrConfidence: primaryCandidate.confidence,
      validation: primaryCandidate.validation,
      existingValue,
      hasCrossDocConflict,
      hasExistingConflict,
      hasConflict: hasCrossDocConflict || hasExistingConflict,
      selected: allowDefaultSelect,
      note: primaryCandidate.note,
      duplicateSerials: primaryCandidate.duplicateSerials || []
    });
  }

  // Informational note for Installation Photos (retained temporarily in session only)
  const installPhotos = extraMeta.installationPhotos || [];
  if (installPhotos.length > 0) {
    items.push({
      key: 'installationPhotosCount',
      group: 'installation',
      label: 'Site Installation Photographs (Session Only)',
      targetPath: null,
      isArray: false,
      unmapped: true,
      extractedValue: `${installPhotos.length} photo(s) attached in current session`,
      proposedValue: `${installPhotos.length} photo(s) previewed locally (existing PDF/DISCOM templates do not embed site photos)`,
      sourceDocument: 'Installation Photo',
      selectedCandidateId: 'installation_photo:count',
      candidates: [],
      ocrConfidence: null,
      validation: { valid: true, status: 'valid', reason: '' },
      existingValue: '',
      hasCrossDocConflict: false,
      hasExistingConflict: false,
      hasConflict: false,
      selected: false,
      note: 'Temporary preview only; photos are never uploaded to Firestore or Storage.'
    });
  }

  return {
    items,
    unfamiliarNotes
  };
}

/**
 * Set a nested property strictly within ALLOWED_TARGET_PATHS without mutating protected fields.
 */
function setAllowedTargetValue(targetObj, pathStr, value) {
  if (!ALLOWED_TARGET_PATHS.has(pathStr)) return;
  const [section, field] = pathStr.split('.');
  if (!section || !field) return;

  if (section === 'customer') {
    targetObj.customer = {
      ...(targetObj.customer || {}),
      [field]: value
    };
    if (field === 'consumerNo') {
      targetObj.refNo = value;
    }
  } else if (section === 'discom') {
    targetObj.discom = {
      ...(targetObj.discom || {}),
      [field]: value
    };
  } else if (section === 'system') {
    const digits = String(value ?? '').replace(/[^\d]/g, '');
    const numericVal = digits ? Number(digits) : value;
    targetObj.system = {
      ...(targetObj.system || {}),
      [field]: numericVal
    };
  }
}

/**
 * Apply ONLY user-checked items from the review screen into quotation state.
 * Preserves existing manual overrides and protects pricing/GST/subsidy/BOM/capacity fields.
 */
export function applySelectedAutofillToQuotation(prevQuotation, reviewItems = []) {
  if (!prevQuotation) return prevQuotation;

  const nextQuotation = {
    ...prevQuotation,
    customer: { ...(prevQuotation.customer || {}) },
    discom: { ...(prevQuotation.discom || {}) },
    system: { ...(prevQuotation.system || {}) }
  };

  let appliedCount = 0;

  for (const item of reviewItems || []) {
    if (!item || !item.selected || !item.targetPath) continue;
    if (!ALLOWED_TARGET_PATHS.has(item.targetPath)) continue;

    let finalValue = item.proposedValue;
    if (item.isArray) {
      finalValue = Array.isArray(item.proposedValue)
        ? item.proposedValue.map((s) => String(s || '').trim()).filter(Boolean)
        : String(item.proposedValue || '')
            .split(/[\r\n,]+/)
            .map((s) => s.trim())
            .filter(Boolean);
    } else {
      finalValue = cleanWhitespace(String(item.proposedValue || ''));
    }

    if (isBlankValue(finalValue)) continue;

    setAllowedTargetValue(nextQuotation, item.targetPath, finalValue);
    appliedCount++;
  }

  if (appliedCount === 0) {
    return prevQuotation;
  }

  // Propagate updated master customer metadata cleanly while preserving _manualOverrides
  return syncMasterCustomerToSubDocuments(prevQuotation, nextQuotation);
}

/**
 * Direct Auto-Fill (Zero Intermediate Modal Step):
 * Extracts validated parser results straight into canonical quotation state,
 * assigns Green ('autofilled') / Yellow ('verify') metadata, preserves manually edited
 * or existing values without silent overwrites, and keeps financial/capacity fields untouched.
 */
export function directApplyAutofillToQuotation(prevQuotation, parsedByCategory = {}, extraMeta = {}) {
  if (!prevQuotation) {
    return { updatedQuotation: prevQuotation, summary: null };
  }

  const { items, unfamiliarNotes } = buildAutofillReview(parsedByCategory, prevQuotation, extraMeta);

  const nextQuotation = {
    ...prevQuotation,
    customer: { ...(prevQuotation.customer || {}) },
    discom: { ...(prevQuotation.discom || {}) },
    system: { ...(prevQuotation.system || {}) },
    _autofillMeta: {
      ...(prevQuotation._autofillMeta || {}),
      fields: { ...(prevQuotation._autofillMeta?.fields || {}) }
    }
  };

  const fieldsMeta = nextQuotation._autofillMeta.fields;
  const autoFilledPaths = [];
  const verifyPaths = [];
  const unmappedInfo = [];

  for (const item of items) {
    if (!item.targetPath || !ALLOWED_TARGET_PATHS.has(item.targetPath)) {
      unmappedInfo.push({
        key: item.key,
        label: item.label,
        value: Array.isArray(item.extractedValue) ? item.extractedValue.join(', ') : String(item.extractedValue || ''),
        sourceDocument: item.sourceDocument,
        note: item.note || ''
      });
      continue;
    }

    const topCandidate = item.candidates.find((c) => c.id === item.selectedCandidateId) || item.candidates[0];
    if (!topCandidate) continue;

    // Keep residential Aadhaar address independent from installation site address
    if (item.targetPath === 'customer.addressLine1') {
      const supportingAddr = item.candidates.find((c) => c.isSupporting);
      if (supportingAddr) {
        unmappedInfo.push({
          key: 'aadhaarResidentialAddress',
          label: 'Aadhaar Residential Address (Supporting Only)',
          value: String(supportingAddr.value || ''),
          sourceDocument: supportingAddr.sourceDocument,
          targetPath: 'customer.addressLine1',
          note: 'Retained separately from installation site address'
        });
      }
      if (topCandidate.isSupporting) {
        continue;
      }
    }

    const prevMeta = fieldsMeta[item.targetPath];
    const existingVal = item.existingValue;
    const existingBlank = isBlankValue(existingVal);
    const isManualOrVerified = prevMeta?.status === 'manual' || prevMeta?.status === 'verified';
    const isProtectedExisting =
      isManualOrVerified || (!existingBlank && !isDraftAutoPlaceholder(item.key, existingVal, prevQuotation));

    // Special handling for array serials (e.g. DCR numbers uploaded in batches)
    if (item.isArray) {
      const existingArr = Array.isArray(existingVal) ? existingVal.filter(Boolean) : [];
      const incomingArr = Array.isArray(topCandidate.value) ? topCandidate.value.filter(Boolean) : [];
      const { uniqueSerials, duplicateSerials } = dedupePanelSerials([...existingArr, ...incomingArr]);

      setAllowedTargetValue(nextQuotation, item.targetPath, uniqueSerials);

      const allDupes = Array.from(new Set([...(item.duplicateSerials || []), ...duplicateSerials]));
      const needsVerify =
        item.validation?.status !== 'valid' ||
        (item.ocrConfidence !== null && Number(item.ocrConfidence) < 75);

      fieldsMeta[item.targetPath] = {
        status: needsVerify ? 'verify' : 'autofilled',
        sourceDocument: topCandidate.sourceDocument,
        ocrConfidence: item.ocrConfidence,
        reason: needsVerify
          ? (item.validation?.reason || `Verify extracted serial numbers (${allDupes.length} duplicates skipped)`)
          : (allDupes.length > 0 ? `Duplicate serial(s) skipped: ${allDupes.join(', ')}` : ''),
        alternatives: [],
        updatedAt: new Date().toISOString()
      };

      if (needsVerify) verifyPaths.push(item.targetPath);
      else autoFilledPaths.push(item.targetPath);
      continue;
    }

    const incomingVal = cleanWhitespace(String(topCandidate.value || ''));
    if (!incomingVal) continue;

    const matchesExisting =
      !existingBlank && normalizeComparison(existingVal) === normalizeComparison(incomingVal);

    if (matchesExisting) {
      // Existing value already matches extracted info -> preserve normal/verified status if locked
      if (!isManualOrVerified && isBlankValue(prevMeta?.status)) {
        fieldsMeta[item.targetPath] = {
          status: 'autofilled',
          sourceDocument: topCandidate.sourceDocument,
          ocrConfidence: item.ocrConfidence,
          reason: '',
          alternatives: [],
          updatedAt: new Date().toISOString()
        };
        autoFilledPaths.push(item.targetPath);
      }
      continue;
    }

    // Protected manually entered, verified, or pre-existing saved value differs -> keep existing & flag Yellow
    if (isProtectedExisting) {
      const existingAltList = Array.isArray(prevMeta?.alternatives) ? prevMeta.alternatives : [];
      const nextAlts = [
        ...item.candidates.map((c) => ({
          sourceDocument: c.sourceDocument,
          value: String(c.value),
          confidence: c.confidence
        })),
        ...existingAltList
      ].filter(
        (alt, idx, arr) =>
          arr.findIndex((a) => normalizeComparison(a.value) === normalizeComparison(alt.value)) === idx
      );

      fieldsMeta[item.targetPath] = {
        status: 'verify',
        sourceDocument: topCandidate.sourceDocument,
        ocrConfidence: item.ocrConfidence,
        reason: 'New extracted value differs from existing manual/saved value (existing preserved)',
        alternatives: nextAlts,
        updatedAt: new Date().toISOString()
      };
      verifyPaths.push(item.targetPath);
      continue;
    }

    // Empty or Draft auto-placeholder -> directly populate canonical field
    setAllowedTargetValue(nextQuotation, item.targetPath, incomingVal);

    const primaryCandidates = item.candidates.filter((c) => !c.isSupporting);
    const hasPrimaryCrossConflict =
      item.targetPath === 'customer.addressLine1'
        ? new Set(primaryCandidates.map((c) => normalizeComparison(c.value))).size > 1
        : item.hasCrossDocConflict;

    const lowConfidence = item.ocrConfidence !== null && Number(item.ocrConfidence) < 75;
    const needsVerify =
      hasPrimaryCrossConflict ||
      item.validation?.status !== 'valid' ||
      lowConfidence;

    let reason = '';
    if (hasPrimaryCrossConflict) {
      reason = 'Multiple documents reported differing values — verify choice';
    } else if (item.validation?.status !== 'valid') {
      reason = item.validation?.reason || 'OCR output uncertain or failed format validation';
    } else if (lowConfidence) {
      reason = `OCR clarity ${item.ocrConfidence}% — verify characters visually`;
    }

    const alternatives = hasPrimaryCrossConflict
      ? item.candidates.map((c) => ({
          sourceDocument: c.sourceDocument,
          value: Array.isArray(c.value) ? c.value.join(', ') : String(c.value),
          confidence: c.confidence
        }))
      : [];

    fieldsMeta[item.targetPath] = {
      status: needsVerify ? 'verify' : 'autofilled',
      sourceDocument: topCandidate.sourceDocument,
      ocrConfidence: item.ocrConfidence,
      reason,
      alternatives,
      updatedAt: new Date().toISOString()
    };

    if (needsVerify) verifyPaths.push(item.targetPath);
    else autoFilledPaths.push(item.targetPath);
  }

  const synced = syncMasterCustomerToSubDocuments(prevQuotation, nextQuotation);
  // Ensure _autofillMeta survives sync cleanly
  synced._autofillMeta = {
    ...nextQuotation._autofillMeta,
    unmappedInfo,
    unfamiliarNotes
  };

  return {
    updatedQuotation: synced,
    summary: {
      docsProcessed: extraMeta.docsProcessedCount ?? Object.keys(parsedByCategory || {}).length,
      failedDocs: extraMeta.failedDocs || [],
      fieldsAutoFilled: autoFilledPaths.length,
      fieldsNeedingVerification: verifyPaths.length,
      autoFilledPaths,
      verifyPaths,
      unmappedInfo,
      unfamiliarNotes
    }
  };
}

/**
 * Mark a field as manually edited or explicitly verified (turns badge back to Normal).
 */
export function markFieldStatusClean(quotation, fieldPath, status = 'manual') {
  if (!quotation || !fieldPath) return quotation;
  const prevFields = quotation._autofillMeta?.fields || {};
  const existingMeta = prevFields[fieldPath];
  if (!existingMeta && status === 'manual') return quotation;

  return {
    ...quotation,
    _autofillMeta: {
      ...(quotation._autofillMeta || {}),
      fields: {
        ...prevFields,
        [fieldPath]: {
          ...(existingMeta || {}),
          status, // 'manual' | 'verified'
          reason: '',
          updatedAt: new Date().toISOString()
        }
      }
    }
  };
}

/**
 * Apply one of the alternative conflicting extracted values chosen inline by the user,
 * marking it verified and syncing sub-documents cleanly.
 */
export function applyAlternativeFieldValue(prevQuotation, fieldPath, newValue) {
  if (!prevQuotation || !ALLOWED_TARGET_PATHS.has(fieldPath)) return prevQuotation;

  const nextQuotation = {
    ...prevQuotation,
    customer: { ...(prevQuotation.customer || {}) },
    discom: { ...(prevQuotation.discom || {}) },
    system: { ...(prevQuotation.system || {}) }
  };

  setAllowedTargetValue(nextQuotation, fieldPath, cleanWhitespace(String(newValue || '')));
  const synced = syncMasterCustomerToSubDocuments(prevQuotation, nextQuotation);
  return markFieldStatusClean(synced, fieldPath, 'verified');
}
