/**
 * Document-Specific Validation, Field Registry & Intelligent Status Indicators
 * Maps directly to actual required fields inspected in:
 *   - Bank Proposal (Page1..7)
 *   - Customer Proposal (CustomerPage1..5)
 *   - Advance Receipt (AdvanceReceiptView)
 *   - GST Tax Invoice (GstInvoiceView)
 *   - DISCOM Package & Excel Export (DiscomReportView)
 */

export const FORM_FIELD_REGISTRY = Object.freeze({
  'customer.name': {
    label: 'Customer Full Name',
    tab: 'client',
    elementId: 'field-customer-name'
  },
  'customer.phone': {
    label: 'Mobile / WhatsApp Number',
    tab: 'client',
    elementId: 'field-customer-phone'
  },
  'customer.addressLine1': {
    label: 'Installation Site Address',
    tab: 'client',
    elementId: 'field-customer-addressLine1'
  },
  'customer.consumerNo': {
    label: 'Electricity Consumer Service No. (USC)',
    tab: 'client',
    elementId: 'field-customer-consumerNo'
  },
  'customer.connectedLoad': {
    label: 'Sanctioned Connected Load',
    tab: 'client',
    elementId: 'field-customer-connectedLoad'
  },
  'customer.phase': {
    label: 'Grid Connection Phase',
    tab: 'client',
    elementId: 'field-customer-phase'
  },
  'customer.rooftopType': {
    label: 'Terrace / Rooftop Type',
    tab: 'client',
    elementId: 'field-customer-rooftopType'
  },
  'customer.district': {
    label: 'District',
    tab: 'client',
    elementId: 'field-customer-district'
  },
  'customer.state': {
    label: 'State',
    tab: 'client',
    elementId: 'field-customer-state'
  },
  'customer.pinCode': {
    label: 'PIN Code',
    tab: 'client',
    elementId: 'field-customer-pinCode'
  },
  'customer.category': {
    label: 'Electricity Tariff Category',
    tab: 'client',
    elementId: 'field-customer-category'
  },
  'system.capacityKw': {
    label: 'Proposed Solar Capacity (kW)',
    tab: 'system',
    elementId: 'field-system-capacityKw'
  },
  'pricing.bankCost': {
    label: 'Bank PO Project Cost (₹)',
    tab: 'pricing',
    elementId: 'field-pricing-bankCost'
  },
  'pricing.customerCost': {
    label: 'Customer Quotation Cost (₹)',
    tab: 'pricing',
    elementId: 'field-pricing-customerCost'
  },
  'receipt.receiptNo': {
    label: 'Receipt Number',
    tab: 'pricing',
    elementId: 'field-receipt-receiptNo'
  },
  'receipt.receiptDate': {
    label: 'Receipt Date',
    tab: 'pricing',
    elementId: 'field-receipt-receiptDate'
  },
  'receipt.advanceAmount': {
    label: 'Advance Amount Received (₹)',
    tab: 'pricing',
    elementId: 'field-receipt-advanceAmount'
  },
  'discom.regNo': {
    label: 'Feasibility / Net Meter Registration No.',
    tab: 'discom',
    elementId: 'field-discom-regNo'
  },
  'discom.regDate': {
    label: 'Feasibility Approval / Reg. Date',
    tab: 'discom',
    elementId: 'field-discom-regDate'
  },
  'discom.poleNumber': {
    label: 'Feeder / Pole Number',
    tab: 'discom',
    elementId: 'field-discom-poleNumber'
  },
  'discom.distributionSection': {
    label: 'DISCOM Section / Sub-Division',
    tab: 'discom',
    elementId: 'field-discom-distributionSection'
  },
  'discom.oldMeterSerial': {
    label: 'Existing Meter Serial No. (Old Meter)',
    tab: 'discom',
    elementId: 'field-discom-oldMeterSerial'
  },
  'discom.newMeterMake': {
    label: 'Net Meter Manufacturer',
    tab: 'discom',
    elementId: 'field-discom-newMeterMake'
  },
  'discom.newMeterSerial': {
    label: 'New Net Meter Serial No.',
    tab: 'discom',
    elementId: 'field-discom-newMeterSerial'
  },
  'discom.newMeterCapacity': {
    label: 'Net Meter Rating / Capacity',
    tab: 'discom',
    elementId: 'field-discom-newMeterCapacity'
  },
  'discom.inverterMake': {
    label: 'Inverter Make & Model',
    tab: 'discom',
    elementId: 'field-discom-inverterMake'
  },
  'discom.inverterSerial': {
    label: 'Inverter Serial Number',
    tab: 'discom',
    elementId: 'field-discom-inverterSerial'
  },
  'discom.inverterCapacity': {
    label: 'Inverter Rated Capacity',
    tab: 'discom',
    elementId: 'field-discom-inverterCapacity'
  },
  'discom.inverterInputVolt': {
    label: 'Inverter Input Voltage',
    tab: 'discom',
    elementId: 'field-discom-inverterInputVolt'
  },
  'discom.inverterOutputVolt': {
    label: 'Inverter Output Voltage',
    tab: 'discom',
    elementId: 'field-discom-inverterOutputVolt'
  },
  'discom.moduleMake': {
    label: 'DCR Module Manufacturer',
    tab: 'discom',
    elementId: 'field-discom-moduleMake'
  },
  'discom.moduleWattage': {
    label: 'DCR Module Wattage',
    tab: 'discom',
    elementId: 'field-discom-moduleWattage'
  },
  'discom.moduleSerials': {
    label: 'DCR Panel Serial Numbers',
    tab: 'discom',
    elementId: 'field-discom-moduleSerials'
  },
  'discom.latitude': {
    label: 'Installation Site Latitude',
    tab: 'discom',
    elementId: 'field-discom-latitude'
  },
  'discom.longitude': {
    label: 'Installation Site Longitude',
    tab: 'discom',
    elementId: 'field-discom-longitude'
  }
});

// Actual required fields per independent document template
export const DOCUMENT_REQUIREMENTS = Object.freeze({
  bank: {
    id: 'bank',
    label: 'Bank Quotation',
    requiredFields: [
      'customer.name',
      'customer.consumerNo',
      'customer.addressLine1',
      'customer.district',
      'customer.state',
      'customer.pinCode',
      'customer.phone',
      'system.capacityKw',
      'pricing.bankCost'
    ],
    verifySensitiveFields: [
      'customer.name',
      'customer.consumerNo',
      'customer.addressLine1',
      'customer.district',
      'customer.state',
      'customer.pinCode',
      'customer.phone',
      'customer.connectedLoad',
      'customer.phase',
      'customer.category'
    ]
  },
  customer: {
    id: 'customer',
    label: 'Customer Quotation',
    requiredFields: [
      'customer.name',
      'customer.consumerNo',
      'customer.addressLine1',
      'customer.phone',
      'system.capacityKw',
      'pricing.customerCost'
    ],
    verifySensitiveFields: [
      'customer.name',
      'customer.consumerNo',
      'customer.addressLine1',
      'customer.district',
      'customer.state',
      'customer.pinCode',
      'customer.phone',
      'customer.connectedLoad',
      'customer.phase',
      'customer.category'
    ]
  },
  receipt: {
    id: 'receipt',
    label: 'Payment Receipt',
    requiredFields: [
      'customer.name',
      'customer.addressLine1',
      'customer.phone',
      'customer.consumerNo',
      'receipt.receiptNo',
      'receipt.receiptDate',
      'receipt.advanceAmount'
    ],
    verifySensitiveFields: [
      'customer.name',
      'customer.addressLine1',
      'customer.phone',
      'customer.consumerNo',
      'customer.district',
      'customer.state',
      'customer.pinCode'
    ]
  },
  invoice: {
    id: 'invoice',
    label: 'GST Invoice',
    requiredFields: [
      'customer.name',
      'customer.addressLine1',
      'customer.district',
      'customer.state',
      'customer.pinCode',
      'customer.phone',
      'customer.consumerNo',
      'pricing.bankCost',
      'discom.moduleSerials',
      'discom.inverterSerial'
    ],
    verifySensitiveFields: [
      'customer.name',
      'customer.addressLine1',
      'customer.district',
      'customer.state',
      'customer.pinCode',
      'customer.phone',
      'customer.consumerNo',
      'discom.moduleSerials',
      'discom.inverterSerial'
    ]
  },
  discom: {
    id: 'discom',
    label: 'DISCOM Report',
    requiredFields: [
      'customer.name',
      'customer.consumerNo',
      'customer.addressLine1',
      'customer.phone',
      'customer.district',
      'customer.state',
      'customer.pinCode',
      'discom.regNo',
      'discom.regDate',
      'discom.poleNumber',
      'discom.oldMeterSerial',
      'discom.newMeterMake',
      'discom.newMeterSerial',
      'discom.inverterSerial',
      'discom.moduleSerials',
      'discom.latitude',
      'discom.longitude'
    ],
    verifySensitiveFields: [
      'customer.name',
      'customer.consumerNo',
      'customer.addressLine1',
      'customer.phone',
      'discom.regNo',
      'discom.regDate',
      'discom.poleNumber',
      'discom.distributionSection',
      'discom.oldMeterSerial',
      'discom.newMeterMake',
      'discom.newMeterSerial',
      'discom.newMeterCapacity',
      'discom.inverterMake',
      'discom.inverterSerial',
      'discom.inverterCapacity',
      'discom.inverterInputVolt',
      'discom.inverterOutputVolt',
      'discom.moduleMake',
      'discom.moduleWattage',
      'discom.moduleSerials',
      'discom.latitude',
      'discom.longitude'
    ]
  },
  excel: {
    id: 'excel',
    label: 'Excel Export',
    requiredFields: ['customer.consumerNo', 'customer.name'],
    verifySensitiveFields: ['customer.consumerNo', 'customer.name']
  }
});

export const ALL_REQUIRED_FIELD_PATHS = new Set(
  Object.values(DOCUMENT_REQUIREMENTS).flatMap((doc) => doc.requiredFields)
);

export function getQuotationValueByPath(quotation, pathStr) {
  if (!quotation || !pathStr) return '';
  if (pathStr === 'receipt.receiptNo') {
    return quotation.receipt?.receiptNo || quotation.masterRefNo || '';
  }
  if (pathStr === 'receipt.receiptDate') {
    return quotation.receipt?.receiptDate || quotation.date || '';
  }
  if (pathStr === 'receipt.advanceAmount') {
    if (quotation.receipt?.advanceAmount !== undefined && quotation.receipt?.advanceAmount !== '') {
      return quotation.receipt.advanceAmount;
    }
    const baseCost = Number(quotation.pricing?.bankCost || quotation.pricing?.customerCost || quotation.pricing?.totalCost || 0);
    return baseCost > 0 ? Math.round(baseCost * 0.1) : '';
  }
  if (pathStr === 'pricing.bankCost') {
    return quotation.pricing?.bankCost ?? quotation.pricing?.totalCost ?? '';
  }
  if (pathStr === 'pricing.customerCost') {
    return quotation.pricing?.customerCost ?? quotation.pricing?.totalCost ?? '';
  }

  const parts = pathStr.split('.');
  let cur = quotation;
  for (const part of parts) {
    if (cur === undefined || cur === null) return '';
    cur = cur[part];
  }
  return cur ?? '';
}

export function isFieldValueEmpty(pathStr, value) {
  if (Array.isArray(value)) {
    return value.filter((v) => String(v || '').trim() !== '').length === 0;
  }
  if (pathStr === 'system.capacityKw' || pathStr === 'pricing.bankCost' || pathStr === 'pricing.customerCost') {
    return !(Number(value) > 0);
  }
  if (pathStr === 'receipt.advanceAmount') {
    return value === undefined || value === null || value === '' || Number.isNaN(Number(value));
  }
  return String(value ?? '').trim() === '';
}

/**
 * Deduplicate equipment serial numbers while strictly preserving leading zeros
 * and original alphanumeric characters.
 */
export function normalizeEquipmentSerialList(rawSerials) {
  const tokens = Array.isArray(rawSerials)
    ? rawSerials
    : typeof rawSerials === 'string'
    ? rawSerials.split(/[\r\n,;]+/)
    : [];

  const uniqueSerials = [];
  const duplicateSerials = [];
  const seen = new Set();

  for (const raw of tokens) {
    const cleaned = String(raw ?? '').trim();
    if (!cleaned) continue;
    const key = cleaned.toUpperCase();
    if (seen.has(key)) {
      if (!duplicateSerials.some((d) => d.toUpperCase() === key)) {
        duplicateSerials.push(cleaned);
      }
      continue;
    }
    seen.add(key);
    uniqueSerials.push(cleaned);
  }

  return { uniqueSerials, duplicateSerials };
}

/**
 * Extract normalized canonical solar panel and inverter serials from quotation.discom
 * alongside panel quantity mismatch / duplicate checks.
 */
export function extractNormalizedEquipmentSerials(quotation) {
  const { uniqueSerials: panelSerials, duplicateSerials } = normalizeEquipmentSerialList(
    quotation?.discom?.moduleSerials
  );
  const inverterSerial = String(quotation?.discom?.inverterSerial ?? '').trim();

  const capacity = Number(quotation?.system?.capacityKw || 0);
  const wattage = Number(quotation?.system?.panelWattage) || 600;
  const expectedPanelsCount = Number(
    quotation?.system?.panelsCount ||
      (capacity > 0 ? Math.max(1, Math.round((capacity * 1000) / wattage)) : 0)
  );

  const countMismatch =
    panelSerials.length > 0 &&
    expectedPanelsCount > 0 &&
    panelSerials.length !== expectedPanelsCount;

  const warnings = [];
  if (duplicateSerials.length > 0) {
    warnings.push(`Duplicate serial(s) removed in output: ${duplicateSerials.join(', ')}`);
  }
  if (countMismatch) {
    warnings.push(
      `Recorded ${panelSerials.length} panel serial(s), while ${expectedPanelsCount} panel(s) are configured in System Specs`
    );
  }

  const equipmentRows = [
    ...panelSerials.map((serial, idx) => ({
      sNo: idx + 1,
      equipment: `Solar Panel ${idx + 1}`,
      serial,
      kind: 'panel',
      index: idx
    })),
    ...(inverterSerial
      ? [
          {
            sNo: panelSerials.length + 1,
            equipment: 'Inverter',
            serial: inverterSerial,
            kind: 'inverter',
            index: 0
          }
        ]
      : [])
  ];

  return {
    panelSerials,
    duplicateSerials,
    inverterSerial,
    expectedPanelsCount,
    countMismatch,
    hasDuplicateSerials: duplicateSerials.length > 0,
    warningReason: warnings.join(' • '),
    equipmentRows
  };
}

/**
 * Adaptive pagination helper for GST Invoice Equipment Serial Numbers:
 * - <= 8 items: Single-column table on Page 1 A4 (e.g., 3kW 5 panels + 1 inverter = 6 rows)
 * - 9..18 items: Compact 2-column side-by-side table on Page 1 A4 (e.g., 5kW 9 panels + 1 inverter = 10 items)
 * - > 18 items: First 16 items in 2-col table on Page 1 + continuation A4 annexure sheet(s)
 */
export function buildGstInvoiceEquipmentPagination(equipmentRows = []) {
  const rows = Array.isArray(equipmentRows) ? equipmentRows : [];
  const SINGLE_COL_PAGE1_MAX = 8;
  const TWO_COL_PAGE1_MAX = 18;
  const PAGE1_OVERFLOW_SLICE = 16;
  const ANNEXURE_PAGE_CAPACITY = 48;

  if (rows.length === 0) {
    return {
      layoutMode: 'empty',
      page1Items: [],
      continuationPages: [],
      hasContinuation: false
    };
  }

  if (rows.length <= SINGLE_COL_PAGE1_MAX) {
    return {
      layoutMode: 'single-column',
      page1Items: rows,
      continuationPages: [],
      hasContinuation: false
    };
  }

  if (rows.length <= TWO_COL_PAGE1_MAX) {
    return {
      layoutMode: 'two-column',
      page1Items: rows,
      continuationPages: [],
      hasContinuation: false
    };
  }

  const page1Items = rows.slice(0, PAGE1_OVERFLOW_SLICE);
  const remaining = rows.slice(PAGE1_OVERFLOW_SLICE);
  const continuationPages = [];
  for (let i = 0; i < remaining.length; i += ANNEXURE_PAGE_CAPACITY) {
    continuationPages.push(remaining.slice(i, i + ANNEXURE_PAGE_CAPACITY));
  }

  return {
    layoutMode: 'two-column',
    page1Items,
    continuationPages,
    hasContinuation: continuationPages.length > 0
  };
}

/**
 * Determine intelligent UI highlight tone for any canonical form field.
 * Returns { tone: 'green' | 'yellow' | 'orange' | 'normal', label, meta }
 */
export function getFieldVisualStatus(fieldPath, quotation) {
  const meta = quotation?._autofillMeta?.fields?.[fieldPath] || null;
  const val = getQuotationValueByPath(quotation, fieldPath);
  const empty = isFieldValueEmpty(fieldPath, val);

  if (fieldPath === 'discom.moduleSerials' && !empty) {
    const eq = extractNormalizedEquipmentSerials(quotation);
    if ((eq.countMismatch || eq.hasDuplicateSerials) && meta?.status !== 'verified') {
      const reason = [meta?.reason, eq.warningReason].filter(Boolean).join(' • ');
      return {
        tone: 'yellow',
        badgeLabel: 'Verify',
        meta: {
          ...(meta || {}),
          status: 'verify',
          sourceDocument: meta?.sourceDocument || 'DCR / System Check',
          reason
        }
      };
    }
  }

  if (meta?.status === 'verify') {
    return { tone: 'yellow', badgeLabel: 'Verify', meta };
  }

  if (empty && ALL_REQUIRED_FIELD_PATHS.has(fieldPath)) {
    return { tone: 'orange', badgeLabel: 'Required', meta };
  }

  if (meta?.status === 'autofilled' && !empty) {
    return { tone: 'green', badgeLabel: 'Auto-filled', meta };
  }

  return { tone: 'normal', badgeLabel: '', meta };
}

/**
 * Compute live readiness for a single document type without blocking on unrelated fields.
 */
export function validateDocumentGeneration(docType, quotation) {
  const spec = DOCUMENT_REQUIREMENTS[docType];
  if (!spec) {
    return {
      id: docType,
      label: docType,
      status: 'ready',
      statusText: 'Ready to Generate',
      missingFields: [],
      verifyFields: [],
      ready: true
    };
  }

  const missingFields = [];
  for (const pathStr of spec.requiredFields) {
    const val = getQuotationValueByPath(quotation, pathStr);
    if (isFieldValueEmpty(pathStr, val)) {
      const reg = FORM_FIELD_REGISTRY[pathStr] || { label: pathStr, tab: 'client', elementId: '' };
      missingFields.push({ path: pathStr, ...reg });
    }
  }

  const verifyFields = [];
  for (const pathStr of spec.verifySensitiveFields) {
    const visual = getFieldVisualStatus(pathStr, quotation);
    if (visual.tone === 'yellow') {
      const reg = FORM_FIELD_REGISTRY[pathStr] || { label: pathStr, tab: 'client', elementId: '' };
      verifyFields.push({
        path: pathStr,
        ...reg,
        reason: visual.meta?.reason || 'Verification required',
        sourceDocument: visual.meta?.sourceDocument || ''
      });
    }
  }

  let status = 'ready';
  let statusText = 'Ready to Generate';
  if (missingFields.length > 0) {
    status = 'missing';
    statusText = 'Missing Required Details';
  } else if (verifyFields.length > 0) {
    status = 'verify';
    statusText = 'Verification Required';
  }

  return {
    id: spec.id,
    label: spec.label,
    status,
    statusText,
    missingFields,
    verifyFields,
    ready: status === 'ready'
  };
}

/**
 * Compute readiness status across all 6 output documents simultaneously.
 */
export function evaluateAllDocumentsReadiness(quotation) {
  return {
    bank: validateDocumentGeneration('bank', quotation),
    customer: validateDocumentGeneration('customer', quotation),
    receipt: validateDocumentGeneration('receipt', quotation),
    invoice: validateDocumentGeneration('invoice', quotation),
    discom: validateDocumentGeneration('discom', quotation),
    excel: validateDocumentGeneration('excel', quotation)
  };
}

/**
 * Subtle Tailwind input border/background classes matching Green / Yellow / Orange / Normal spec.
 */
export function getSmartInputToneClasses(tone = 'normal') {
  switch (tone) {
    case 'green':
      return 'border-emerald-400 bg-emerald-50/35 focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600';
    case 'yellow':
      return 'border-amber-400 bg-amber-50/50 focus:ring-2 focus:ring-amber-600 focus:border-amber-600';
    case 'orange':
      return 'border-orange-400 bg-orange-50/40 focus:ring-2 focus:ring-orange-600 focus:border-orange-600';
    default:
      return 'border-slate-300 bg-white focus:ring-2 focus:ring-slate-900';
  }
}
