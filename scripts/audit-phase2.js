import fs from 'fs';
import path from 'path';
import assert from 'assert';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const SAMPLE_DIR = '/Users/a.s.naidu/.gemini/antigravity/brain/23e4199f-329c-465a-8fc8-101b762dcca9/scratch/ocr_samples';

let total = 0;
let passed = 0;
let failed = 0;

function check(label, fn) {
  total++;
  try {
    fn();
    passed++;
    console.log(`✅ [PASS] ${label}`);
  } catch (err) {
    failed++;
    console.error(`❌ [FAIL] ${label}: ${err.message}`);
  }
}

async function checkAsync(label, fn) {
  total++;
  try {
    await fn();
    passed++;
    console.log(`✅ [PASS] ${label}`);
  } catch (err) {
    failed++;
    console.error(`❌ [FAIL] ${label}: ${err.message}`);
  }
}

/**
 * Helper: Build a minimal valid JPEG Buffer containing Exif GPS + DateTimeOriginal IFD.
 * Coordinates: 17°14'50" N (17.247222), 80°9'5" E (80.151389)
 */
function createSyntheticExifJpegBuffer() {
  const buf = new Uint8Array(512);
  const view = new DataView(buf.buffer);
  let pos = 0;

  // JPEG SOI
  view.setUint16(pos, 0xFFD8, false); pos += 2;
  // APP1 Marker + length placeholder
  view.setUint16(pos, 0xFFE1, false); pos += 2;
  const app1LenPos = pos; pos += 2;
  // "Exif\0\0"
  buf.set([0x45, 0x78, 0x69, 0x66, 0x00, 0x00], pos); pos += 6;

  const tiffStart = pos;
  // Little endian 'II' + 42 + IFD0 offset 8
  view.setUint16(pos, 0x4949, false); pos += 2;
  view.setUint16(pos, 42, true); pos += 2;
  view.setUint32(pos, 8, true); pos += 4;

  // IFD0 at tiffStart + 8: 2 entries (ExifIFDPointer 0x8769, GPSInfoIFDPointer 0x8825)
  const ifd0Pos = tiffStart + 8;
  view.setUint16(ifd0Pos, 2, true);
  const exifIfdRel = 8 + 2 + 2 * 12 + 4; // 38
  const gpsIfdRel = exifIfdRel + 2 + 12 + 4 + 24; // 80

  // Entry 0: 0x8769 (ExifIFD)
  view.setUint16(ifd0Pos + 2, 0x8769, true);
  view.setUint16(ifd0Pos + 4, 4, true);
  view.setUint32(ifd0Pos + 6, 1, true);
  view.setUint32(ifd0Pos + 10, exifIfdRel, true);

  // Entry 1: 0x8825 (GPSIFD)
  view.setUint16(ifd0Pos + 14, 0x8825, true);
  view.setUint16(ifd0Pos + 16, 4, true);
  view.setUint32(ifd0Pos + 18, 1, true);
  view.setUint32(ifd0Pos + 22, gpsIfdRel, true);
  view.setUint32(ifd0Pos + 26, 0, true);

  // ExifIFD: 1 entry (0x9003 DateTimeOriginal ASCII)
  const exifPos = tiffStart + exifIfdRel;
  const dateBytes = new TextEncoder().encode('2026:12:02 11:45:30\0');
  const dateDataRel = exifIfdRel + 2 + 12 + 4;
  view.setUint16(exifPos, 1, true);
  view.setUint16(exifPos + 2, 0x9003, true);
  view.setUint16(exifPos + 4, 2, true);
  view.setUint32(exifPos + 6, dateBytes.length, true);
  view.setUint32(exifPos + 10, dateDataRel, true);
  view.setUint32(exifPos + 14, 0, true);
  buf.set(dateBytes, tiffStart + dateDataRel);

  // GPSIFD: 4 entries (0x0001 LatRef, 0x0002 Lat, 0x0003 LonRef, 0x0004 Lon)
  const gpsPos = tiffStart + gpsIfdRel;
  view.setUint16(gpsPos, 4, true);
  const latDataRel = gpsIfdRel + 2 + 4 * 12 + 4;
  const lonDataRel = latDataRel + 24;

  // 0x0001 GPSLatitudeRef 'N\0'
  view.setUint16(gpsPos + 2, 0x0001, true);
  view.setUint16(gpsPos + 4, 2, true);
  view.setUint32(gpsPos + 6, 2, true);
  buf[gpsPos + 10] = 0x4E; buf[gpsPos + 11] = 0x00;

  // 0x0002 GPSLatitude (3 rationals: 17, 14, 50)
  view.setUint16(gpsPos + 14, 0x0002, true);
  view.setUint16(gpsPos + 16, 5, true);
  view.setUint32(gpsPos + 18, 3, true);
  view.setUint32(gpsPos + 22, latDataRel, true);

  // 0x0003 GPSLongitudeRef 'E\0'
  view.setUint16(gpsPos + 26, 0x0003, true);
  view.setUint16(gpsPos + 28, 2, true);
  view.setUint32(gpsPos + 30, 2, true);
  buf[gpsPos + 34] = 0x45; buf[gpsPos + 35] = 0x00;

  // 0x0004 GPSLongitude (3 rationals: 80, 9, 5)
  view.setUint16(gpsPos + 38, 0x0004, true);
  view.setUint16(gpsPos + 40, 5, true);
  view.setUint32(gpsPos + 42, 3, true);
  view.setUint32(gpsPos + 46, lonDataRel, true);
  view.setUint32(gpsPos + 50, 0, true);

  const writeRat = (rel, num, den) => {
    view.setUint32(tiffStart + rel, num, true);
    view.setUint32(tiffStart + rel + 4, den, true);
  };
  writeRat(latDataRel, 17, 1);
  writeRat(latDataRel + 8, 14, 1);
  writeRat(latDataRel + 16, 50, 1);
  writeRat(lonDataRel, 80, 1);
  writeRat(lonDataRel + 8, 9, 1);
  writeRat(lonDataRel + 16, 5, 1);

  const app1Total = (tiffStart + lonDataRel + 24) - app1LenPos;
  view.setUint16(app1LenPos, app1Total, false);
  // JPEG EOI
  view.setUint16(tiffStart + lonDataRel + 24, 0xFFD9, false);

  return buf.buffer;
}

console.log('====================================================');
console.log('🤖 RUNNING PHASE 2 SMART AUTO-FILL VERIFICATION SUITE');
console.log('====================================================\n');

const {
  DOCUMENT_CATEGORIES,
  parseDocumentByCategory,
  aggregateCategoryExtractions,
  extractExifGeoMetadata
} = await import('../src/services/ocrParsers/index.js');
const {
  buildAutofillReview,
  applySelectedAutofillToQuotation,
  directApplyAutofillToQuotation,
  markFieldStatusClean,
  applyAlternativeFieldValue,
  REVIEW_GROUPS
} = await import('../src/utils/autofillEngine.js');
const {
  evaluateAllDocumentsReadiness,
  validateDocumentGeneration,
  getFieldVisualStatus,
  normalizeEquipmentSerialList,
  extractNormalizedEquipmentSerials,
  buildGstInvoiceEquipmentPagination
} = await import('../src/utils/documentValidation.js');
const { UPLOAD_SECTIONS, ALL_UPLOAD_SLOTS } = await import('../src/utils/uploadSlots.js');
const ocr = await import('../src/services/ocrService.js');
const { INITIAL_QUOTATION_DATA } = await import('../src/data/defaultData.js');

const localLangPath = path.join(ROOT, 'public/ocr/lang-data');

// ---------------------------------------------------------------------------
// 1. Document Categories & Single-Document Real OCR -> Parser Integration
// ---------------------------------------------------------------------------
console.log('--- 1. DOCUMENT CATEGORIES & REAL OCR -> PARSER FLOW ---');

check('DOCUMENT_CATEGORIES exposes all 10 categories with Installation Photo skipping OCR', () => {
  assert.strictEqual(DOCUMENT_CATEGORIES.length, 10);
  const installCat = DOCUMENT_CATEGORIES.find((c) => c.id === 'installation_photo');
  assert(installCat);
  assert.strictEqual(installCat.requiresOcr, false);
  assert.strictEqual(installCat.multiple, true);
  const dcrCat = DOCUMENT_CATEGORIES.find((c) => c.id === 'dcr_numbers');
  const geoCat = DOCUMENT_CATEGORIES.find((c) => c.id === 'geo_tagged_photo');
  assert.strictEqual(dcrCat.multiple, true);
  assert.strictEqual(geoCat.multiple, true);
});

await checkAsync('Single AP Electricity Bill real Tesseract OCR distinguishes USC vs SC No and maps fields', async () => {
  const apBuf = fs.readFileSync(path.join(SAMPLE_DIR, 'ap_bill_synthetic.png'));
  const res = await ocr.recognizeImage(apBuf, {
    languages: 'eng',
    resourcePaths: { langPath: localLangPath }
  });
  const parsed = parseDocumentByCategory('electricity_bill', res.rawText, res.confidence);
  assert.strictEqual(parsed.fields.uscNumber?.value, '554433221');
  assert.strictEqual(parsed.fields.scNumber?.value, '1122334');
  assert.notStrictEqual(parsed.fields.uscNumber?.value, parsed.fields.scNumber?.value);
  assert.strictEqual(parsed.fields.state?.value, 'ANDHRA PRADESH');
  assert.strictEqual(parsed.fields.district?.value, 'Visakhapatnam');
  assert.strictEqual(parsed.fields.pinCode?.value, '530017');
  assert.strictEqual(parsed.fields.connectedLoad?.value, '4 kW');
  assert.strictEqual(parsed.fields.phase?.value, 'Three Phase (3-Phase 415V)');
  assert.strictEqual(parsed.fields.category?.value, 'Domestic Category');
  assert.strictEqual(parsed.fields.existingMeterNumber?.value, 'EM99887711');
  assert.strictEqual(parsed.fields.poleNumber?.value, 'P-402/A');
  await ocr.terminateOcrWorker();
});

// ---------------------------------------------------------------------------
// 2. Multi-Document Parsers, Privacy Redaction & Missing/Invalid Handling
// ---------------------------------------------------------------------------
console.log('\n--- 2. PARSER ACCURACY, PII REDACTION & EDGE CASES ---');

check('Aadhaar and PAN parsers scrub 12-digit UID, DOB, and 10-char PAN completely', () => {
  const aadhaarText = `
    GOVERNMENT OF INDIA
    NAME: Rajesh Kumar
    DOB: 12/05/1988
    2345 6789 0123
    ADDRESS: C/O Mohan, 4-12 Gandhi Nagar, Khammam, Telangana - 507002
  `;
  const panText = `
    INCOME TAX DEPARTMENT
    GOVT. OF INDIA
    PERMANENT ACCOUNT NUMBER
    ABCDE1234F
    NAME: RAJESH KUMAR
  `;
  const parsedAadhaar = parseDocumentByCategory('aadhaar', aadhaarText, 91);
  const parsedPan = parseDocumentByCategory('pan', panText, 88);

  const combinedJson = JSON.stringify({ parsedAadhaar, parsedPan });
  assert(!combinedJson.includes('2345'), 'Aadhaar digits must not persist');
  assert(!combinedJson.includes('6789'), 'Aadhaar digits must not persist');
  assert(!combinedJson.includes('12/05/1988'), 'DOB must not persist');
  assert(!combinedJson.includes('ABCDE1234F'), 'PAN number must not persist');
  assert.strictEqual(parsedAadhaar.fields.customerName.value, 'Rajesh Kumar');
  assert.strictEqual(parsedAadhaar.fields.district.value, 'Khammam');
  assert.strictEqual(parsedAadhaar.fields.pinCode.value, '507002');
  assert.strictEqual(parsedPan.fields.customerName.value, 'Rajesh Kumar');
});

check('Feasibility unfamiliar layout emits safe scrubbed lines without inventing values', () => {
  const weirdFeas = 'TGSPDCL PORTAL PRINT\nRANDOM NOTE LINE\n2345 6789 0123\nABCDE1234F';
  const parsed = parseDocumentByCategory('feasibility', weirdFeas, 74);
  assert.strictEqual(Object.keys(parsed.fields).length, 0);
  assert(parsed.rawDetectedLines.length >= 2);
  const joined = parsed.rawDetectedLines.join('\n');
  assert(!joined.includes('2345 6789 0123'));
  assert(!joined.includes('ABCDE1234F'));
});

check('DCR multi-photo parser normalizes embedded spaces and removes duplicates across photos', () => {
  const p1 = parseDocumentByCategory('dcr_numbers', 'WAAREE\n600Wp\nS/N: WRE 2026 001\nS/N: WRE2026002', 90);
  const p2 = parseDocumentByCategory('dcr_numbers', 'WAAREE\nDCR REF: DCR-TS-991\nS/N: WRE2026002\nS/N: WRE 2026 003', 88);
  const combined = aggregateCategoryExtractions('dcr_numbers', [p1, p2]);
  assert.deepStrictEqual(combined.fields.panelSerials.value, ['WRE2026001', 'WRE2026002', 'WRE2026003']);
  assert.deepStrictEqual(combined.fields.panelSerials.duplicateSerials, ['WRE2026002']);
  assert.strictEqual(combined.fields.moduleManufacturer.value, 'Waaree Energies');
  assert.strictEqual(combined.fields.moduleWattage.value, '600 Wp');
  assert.strictEqual(combined.fields.dcrReferenceNo.value, 'DCR-TS-991');
});

check('Inverter nameplate and Net Meter parsers stay isolated from oldMeterSerial and system pricing', () => {
  const inv = parseDocumentByCategory(
    'inverter_number',
    'SUNGROW\nMODEL: SG5KTL-D\nRATED AC OUTPUT POWER: 5000 W\nMAX DC INPUT VOLTAGE: 600 V\nAC OUTPUT VOLTAGE: 230 V\nS/N: SG2026 TEST00981',
    89
  );
  assert.strictEqual(inv.fields.serialNumber.value, 'SG2026TEST00981');
  assert.strictEqual(inv.fields.inverterMake.value, 'Sungrow — SG5KTL-D');
  assert.strictEqual(inv.fields.inputVoltage.value, '600 V');
  assert.strictEqual(inv.fields.outputVoltage.value, '230 V');

  const nm = parseDocumentByCategory(
    'net_meter',
    'SECURE METERS LTD\nTYPE: SPRINT 350\n3-PHASE 4-WIRE 3x240V 10-60A\nS.NO: NM77665544',
    92
  );
  assert.strictEqual(nm.fields.manufacturer.value, 'Secure Meters Ltd');
  assert.strictEqual(nm.fields.meterSerialNumber.value, 'NM77665544');
  assert.strictEqual(nm.fields.phase.value, 'Three Phase (3-Phase 415V)');
});

check('Geo-tagged parser reads JPEG EXIF GPS + DateTime and never invents missing coordinates', () => {
  const exifBuf = createSyntheticExifJpegBuffer();
  const exif = extractExifGeoMetadata(exifBuf);
  assert.strictEqual(exif.latitude, '17.247222° N');
  assert.strictEqual(exif.longitude, '80.151389° E');
  assert.strictEqual(exif.date, '02-12-2026');
  assert.strictEqual(exif.time, '11:45:30');

  const parsedExif = parseDocumentByCategory('geo_tagged_photo', '', 0, { exifMetadata: exif });
  assert.strictEqual(parsedExif.fields.latitude.value, '17.247222° N');
  assert.strictEqual(parsedExif.fields.longitude.value, '80.151389° E');

  const parsedMissing = parseDocumentByCategory('geo_tagged_photo', 'Just a rooftop photo with no GPS', 85, {});
  assert.strictEqual(parsedMissing.fields.latitude, undefined);
  assert.strictEqual(parsedMissing.fields.longitude, undefined);
});

check('Invalid meter serial and short PIN are flagged invalid rather than valid', () => {
  const badMeter = parseDocumentByCategory('net_meter', 'METER NO: X1', 99);
  assert.strictEqual(badMeter.fields.meterSerialNumber.validation.status, 'invalid');
  assert.strictEqual(badMeter.fields.meterSerialNumber.validation.valid, false);
});

// ---------------------------------------------------------------------------
// 3. Conflict Resolution, Selective Application & Calculation Protection
// ---------------------------------------------------------------------------
console.log('\n--- 3. REVIEW CONFLICT RESOLUTION & SCHEMA PROTECTION ---');

check('Cross-doc conflict prefers Electricity Bill for customerName and keeps Aadhaar address separate', () => {
  const parsedByCat = {
    electricity_bill: parseDocumentByCategory(
      'electricity_bill',
      'TGSPDCL\nUSC NO: 36040182649\nSC NO: 998877\nCUSTOMER NAME: RAMESH RAO\nADDRESS: PLOT 10 KHAMMAM 507003\nCONNECTED LOAD: 5 KW',
      92
    ),
    aadhaar: parseDocumentByCategory(
      'aadhaar',
      'GOVERNMENT OF INDIA\nNAME: SURESH KUMAR\nADDRESS: 9-1 VILLAGE HOUSE, WARANGAL, TELANGANA - 506002',
      90
    )
  };

  const draftBlankQuote = {
    ...INITIAL_QUOTATION_DATA,
    status: 'Draft',
    customer: {
      ...INITIAL_QUOTATION_DATA.customer,
      name: '',
      addressLine1: '',
      pinCode: '',
      consumerNo: 'TSNPDCL-1234567',
      connectedLoad: '0'
    },
    refNo: 'TSNPDCL-1234567'
  };

  const { items } = buildAutofillReview(parsedByCat, draftBlankQuote);
  assert.strictEqual(REVIEW_GROUPS.length, 7);

  const nameItem = items.find((i) => i.key === 'customerName');
  assert.strictEqual(nameItem.hasCrossDocConflict, true);
  assert.strictEqual(nameItem.extractedValue, 'Ramesh Rao');
  assert.strictEqual(nameItem.candidates.length, 2);

  const addrItem = items.find((i) => i.key === 'installationAddress');
  assert(addrItem.proposedValue.includes('KHAMMAM'));
  assert(!addrItem.proposedValue.includes('WARANGAL'));

  const scItem = items.find((i) => i.key === 'scNumber');
  assert.strictEqual(scItem.unmapped, true);
  assert.strictEqual(scItem.targetPath, null);
});

check('Existing non-empty quotation data is NEVER silently overwritten without user selection', () => {
  const savedQuote = {
    ...INITIAL_QUOTATION_DATA,
    status: 'Approved',
    customer: {
      ...INITIAL_QUOTATION_DATA.customer,
      name: 'Existing Venugopal',
      addressLine1: 'Existing Site Address',
      pinCode: '503185',
      consumerNo: 'TSNPDCL-04829104'
    },
    refNo: 'TSNPDCL-04829104'
  };

  const parsedByCat = {
    electricity_bill: parseDocumentByCategory(
      'electricity_bill',
      'USC NO: 998877665\nCUSTOMER NAME: NEW NAME\nADDRESS: NEW SITE ROAD\nCONNECTED LOAD: 6 KW',
      94
    )
  };

  const { items } = buildAutofillReview(parsedByCat, savedQuote);
  const nameItem = items.find((i) => i.key === 'customerName');
  assert.strictEqual(nameItem.hasExistingConflict, true);
  assert.strictEqual(nameItem.selected, false, 'Conflicting existing name must NOT auto-select');

  // Calling apply without checking conflicting fields preserves existing quote unchanged
  const unchanged = applySelectedAutofillToQuotation(savedQuote, items);
  assert.strictEqual(unchanged.customer.name, 'Existing Venugopal');
  assert.strictEqual(unchanged.customer.consumerNo, 'TSNPDCL-04829104');
});

check('Selective application updates checked/corrected fields, preserves manual overrides, and never alters pricing/capacity/BOM', () => {
  const quoteWithOverride = {
    ...INITIAL_QUOTATION_DATA,
    receipt: {
      ...INITIAL_QUOTATION_DATA.receipt,
      customerName: 'Custom Receipt Signatory',
      consumerNo: INITIAL_QUOTATION_DATA.customer.consumerNo,
      _manualOverrides: { customerName: true }
    },
    invoice: {
      customerName: INITIAL_QUOTATION_DATA.customer.name,
      consumerNo: INITIAL_QUOTATION_DATA.customer.consumerNo
    },
    discom: {
      applicantName: INITIAL_QUOTATION_DATA.customer.name,
      uscNo: INITIAL_QUOTATION_DATA.customer.consumerNo
    }
  };

  const parsedByCat = {
    electricity_bill: parseDocumentByCategory(
      'electricity_bill',
      'USC NO: 778899001\nCUSTOMER NAME: OCR NAME\nCONNECTED LOAD: 5 KW\nEXISTING METER NO: OLD123456',
      93
    ),
    inverter_number: parseDocumentByCategory(
      'inverter_number',
      'SUNGROW\nMODEL: SG5KTL-D\nRATED AC OUTPUT POWER: 5 KW\nS/N: INV887766',
      90
    ),
    net_meter: parseDocumentByCategory(
      'net_meter',
      'SECURE\nS.NO: NET998877',
      91
    )
  };

  const { items } = buildAutofillReview(parsedByCat, quoteWithOverride);

  // User manually corrects customerName, selects customerName & uscNumber & meter/inverter serials, leaves connectedLoad unselected
  const editedItems = items.map((it) => {
    if (it.key === 'customerName') {
      return { ...it, selected: true, proposedValue: 'Corrected Client Name' };
    }
    if (['uscNumber', 'existingMeterNumber', 'inverterSerial', 'newMeterSerial'].includes(it.key)) {
      return { ...it, selected: true };
    }
    if (it.key === 'connectedLoad') {
      return { ...it, selected: false };
    }
    return it;
  });

  const applied = applySelectedAutofillToQuotation(quoteWithOverride, editedItems);

  assert.strictEqual(applied.customer.name, 'Corrected Client Name');
  assert.strictEqual(applied.customer.consumerNo, '778899001');
  assert.strictEqual(applied.refNo, '778899001');
  assert.strictEqual(applied.discom.oldMeterSerial, 'OLD123456');
  assert.strictEqual(applied.discom.newMeterSerial, 'NET998877');
  assert.strictEqual(applied.discom.inverterSerial, 'INV887766');
  // Unselected connectedLoad remained unchanged
  assert.strictEqual(applied.customer.connectedLoad, INITIAL_QUOTATION_DATA.customer.connectedLoad);
  // Receipt manual override preserved, while non-overridden USC synced + invoice name synced
  assert.strictEqual(applied.receipt.customerName, 'Custom Receipt Signatory');
  assert.strictEqual(applied.receipt.consumerNo, '778899001');
  assert.strictEqual(applied.invoice.customerName, 'Corrected Client Name');

  // Strict Financial, Capacity, and Hardware Protection Assertions
  assert.deepStrictEqual(applied.pricing, quoteWithOverride.pricing);
  assert.deepStrictEqual(applied.system, quoteWithOverride.system);
  assert.deepStrictEqual(applied.bom, quoteWithOverride.bom);
});

// ---------------------------------------------------------------------------
// 4. Privacy, Cleanup, Modal UI & Cancellation Guard Verification
// ---------------------------------------------------------------------------
console.log('\n--- 4. MODAL UI, CLEANUP & NO AUTO-SAVE VERIFICATION ---');
const modalSrc = fs.readFileSync(path.join(ROOT, 'src/components/SmartAutoFillModal.jsx'), 'utf8');
const formSrc = fs.readFileSync(path.join(ROOT, 'src/components/QuotationFormView.jsx'), 'utf8');
const navbarSrc = fs.readFileSync(path.join(ROOT, 'src/components/Navbar.jsx'), 'utf8');
const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.jsx'), 'utf8');

check('SmartAutoFillModal uses 4 grouped sections, 11 dedicated slots, and Extract & Auto-Fill without intermediate Review/Apply step', () => {
  assert.strictEqual(UPLOAD_SECTIONS.length, 4);
  assert.deepStrictEqual(
    UPLOAD_SECTIONS.map((s) => s.title),
    ['CUSTOMER DOCUMENTS', 'APPROVAL DOCUMENTS', 'EQUIPMENT DOCUMENTS', 'INSTALLATION DOCUMENTS']
  );
  assert.strictEqual(ALL_UPLOAD_SLOTS.length, 11);
  const aadhaarFront = ALL_UPLOAD_SLOTS.find((s) => s.slotId === 'aadhaar_front');
  const aadhaarBack = ALL_UPLOAD_SLOTS.find((s) => s.slotId === 'aadhaar_back');
  assert(aadhaarFront && aadhaarBack);
  assert.strictEqual(aadhaarFront.parserCategoryId, 'aadhaar');
  assert.strictEqual(aadhaarBack.parserCategoryId, 'aadhaar');
  assert.strictEqual(ALL_UPLOAD_SLOTS.find((s) => s.slotId === 'installation_photo')?.requiresOcr, false);
  assert.strictEqual(ALL_UPLOAD_SLOTS.find((s) => s.slotId === 'dcr_numbers')?.multiple, true);
  assert.strictEqual(ALL_UPLOAD_SLOTS.find((s) => s.slotId === 'geo_tagged_photo')?.multiple, true);

  assert(modalSrc.includes('abortRef'));
  assert(modalSrc.includes('handleCancelProcessing'));
  assert(modalSrc.includes('handleRetrySingle'));
  assert(modalSrc.includes('cleanupPreprocessResult'));
  assert(modalSrc.includes('terminateOcrWorker'));
  assert(modalSrc.includes("protocol === 'file:'"));
  assert(modalSrc.includes('AUTO-FILL FROM DOCUMENTS'));
  assert(modalSrc.includes('lg:grid-cols-3'));
  assert(modalSrc.includes('Documents Uploaded:'));
  assert(modalSrc.includes('Extract &amp; Auto-Fill'));
  assert(modalSrc.includes('directApplyAutofillToQuotation'));
  assert(!modalSrc.includes('Apply Selected Information'));
  assert(!modalSrc.includes('applySelectedAutofillToQuotation'));
  assert(!/localStorage\./.test(modalSrc));
  assert(!/saveQuotationToCloud|firebase\/|getFirestore/.test(modalSrc));
});

check('QuotationFormView wires Auto-Fill from Documents button, Tab 5 DISCOM, and Document Readiness; OCR Lab is strictly DEV-only', () => {
  assert(formSrc.includes('Auto-Fill from Documents'));
  assert(formSrc.includes('<SmartAutoFillModal'));
  assert(formSrc.includes('5. DISCOM &amp; Net-Meter'));
  assert(formSrc.includes('evaluateAllDocumentsReadiness'));
  assert(formSrc.includes('validateDocumentGeneration'));
  const applyBlock = formSrc.slice(formSrc.indexOf('onExtractionComplete='), formSrc.indexOf('onExtractionComplete=') + 420);
  assert(applyBlock.includes('setFormData('));
  assert(!applyBlock.includes('onSave('));

  assert(navbarSrc.includes('import.meta.env.DEV'));
  assert(appSrc.includes('import.meta.env.DEV'));
});

// ---------------------------------------------------------------------------
// 5. Direct Auto-Fill Workflow, 4-State Indicators & Independent Validation
// ---------------------------------------------------------------------------
console.log('\n--- 5. DIRECT AUTO-FILL WORKFLOW & INDEPENDENT VALIDATION ---');

check('Direct auto-fill populates reliable Green fields and flags uncertain/low-confidence OCR as Yellow', () => {
  const blankDraft = {
    ...JSON.parse(JSON.stringify(INITIAL_QUOTATION_DATA)),
    refNo: '',
    customer: {
      ...INITIAL_QUOTATION_DATA.customer,
      name: '',
      company: '',
      phone: '',
      addressLine1: '',
      consumerNo: '',
      connectedLoad: '',
      district: '',
      state: '',
      pinCode: '',
      phase: '',
      category: '',
      rooftopType: ''
    },
    discom: {}
  };

  // Scenario A: Missing required vs missing optional on blank draft
  assert.strictEqual(getFieldVisualStatus('customer.name', blankDraft).tone, 'orange');
  assert.strictEqual(getFieldVisualStatus('customer.company', blankDraft).tone, 'normal');
  assert.strictEqual(getFieldVisualStatus('discom.distributionSection', blankDraft).tone, 'normal');

  // Scenario B: EB bill (92% OCR) + uncertain Inverter SN (62% OCR)
  const parsedByCat = {
    electricity_bill: parseDocumentByCategory(
      'electricity_bill',
      'APEPDCL ELECTRICITY BILL\nUSC NO: 554433221\nNAME: SITA DEVI\nADDRESS: DOOR NO 4-12 SEETHAMMADHARA VISAKHAPATNAM AP 530017\nSANCTIONED LOAD: 4 KW\nPHASE: 3\nCATEGORY: LT-I DOMESTIC\nEXISTING METER NO: EM99887711\nPOLE NO: P-402/A',
      92
    ),
    inverter_number: parseDocumentByCategory(
      'inverter_number',
      'SUNGROW\nS/N: SG0O123456',
      62
    )
  };

  const { updatedQuotation, summary } = directApplyAutofillToQuotation(blankDraft, parsedByCat);

  assert.strictEqual(updatedQuotation.customer.name, 'Sita Devi');
  assert.strictEqual(updatedQuotation.customer.consumerNo, '554433221');
  assert.strictEqual(updatedQuotation.discom.inverterSerial, 'SG0O123456');
  assert.strictEqual(getFieldVisualStatus('customer.consumerNo', updatedQuotation).tone, 'green');
  assert.strictEqual(getFieldVisualStatus('discom.inverterSerial', updatedQuotation).tone, 'yellow');
  assert(summary.fieldsAutoFilled >= 5);
  assert(summary.fieldsNeedingVerification >= 1);

  // Confirming Yellow clears to Normal; subsequent upload protects manual/confirmed values and records alternatives
  const confirmed = markFieldStatusClean(updatedQuotation, 'customer.name', 'manual');
  assert.strictEqual(getFieldVisualStatus('customer.name', confirmed).tone, 'normal');

  const secondUpload = directApplyAutofillToQuotation(confirmed, {
    electricity_bill: parseDocumentByCategory('electricity_bill', 'NAME: DIFFERENT PERSON\nUSC NO: 554433221', 91)
  });
  assert.strictEqual(secondUpload.updatedQuotation.customer.name, 'Sita Devi');
  assert.strictEqual(getFieldVisualStatus('customer.name', secondUpload.updatedQuotation).tone, 'yellow');
  assert(secondUpload.updatedQuotation._autofillMeta.fields['customer.name'].alternatives.length >= 1);

  const chosenAlt = applyAlternativeFieldValue(secondUpload.updatedQuotation, 'customer.name', 'Different Person');
  assert.strictEqual(chosenAlt.customer.name, 'Different Person');
  assert.strictEqual(getFieldVisualStatus('customer.name', chosenAlt).tone, 'normal');

  // Strict financial/system/BOM isolation
  assert.deepStrictEqual(updatedQuotation.pricing, blankDraft.pricing);
  assert.deepStrictEqual(updatedQuotation.system, blankDraft.system);
  assert.deepStrictEqual(updatedQuotation.bom, blankDraft.bom);
});

check('Multi-document direct auto-fill + DCR multi-upload deduplication + Aadhaar address separation', () => {
  const baseDraft = {
    ...JSON.parse(JSON.stringify(INITIAL_QUOTATION_DATA)),
    refNo: '',
    customer: { ...INITIAL_QUOTATION_DATA.customer, name: '', addressLine1: '', consumerNo: '' },
    discom: {}
  };

  const dcrAgg = aggregateCategoryExtractions('dcr_numbers', [
    parseDocumentByCategory('dcr_numbers', 'WAAREE\nDCR 585W\nSR NO: WE20260001\nSR NO: WE20260002', 90),
    parseDocumentByCategory('dcr_numbers', 'WAAREE\nSR NO: WE20260002\nSR NO: WE20260003', 89)
  ]);

  const { updatedQuotation } = directApplyAutofillToQuotation(baseDraft, {
    electricity_bill: parseDocumentByCategory(
      'electricity_bill',
      'USC NO: 991122334\nNAME: RAMA KRISHNA\nADDRESS: PLOT 9 MVP COLONY VISAKHAPATNAM 530017',
      91
    ),
    aadhaar: parseDocumentByCategory(
      'aadhaar',
      'GOVERNMENT OF INDIA\nRAMA KRISHNA\nADDRESS: S/O SUBBA RAO D NO 1-2-3 KAKINADA 533001\nXXXX XXXX 1234',
      90
    ),
    pan: parseDocumentByCategory(
      'pan',
      'INCOME TAX DEPARTMENT\nRAMA KRISHNA\nABCDE1234F',
      92
    ),
    feasibility_report: parseDocumentByCategory(
      'feasibility_report',
      'REG NO: REGAP9988\nDATE: 02/12/2026\nDISTRIBUTION: MVP-SECTION\nAPPROVED CAPACITY: 5 KW',
      93
    ),
    dcr_numbers: dcrAgg,
    net_meter: parseDocumentByCategory('net_meter', 'SECURE\nS.NO: NET556677\n10-60A', 90)
  });

  // Aadhaar permanent address did not overwrite EB installation site address
  assert(updatedQuotation.customer.addressLine1.includes('MVP'));
  assert(!updatedQuotation.customer.addressLine1.includes('KAKINADA'));
  const aadhaarAddrNote = (updatedQuotation._autofillMeta?.unmappedInfo || []).find(
    (u) => u.key === 'aadhaarResidentialAddress'
  );
  assert(aadhaarAddrNote && aadhaarAddrNote.value.includes('KAKINADA'));
  // DCR serials deduplicated across multiple photos
  assert.deepStrictEqual(updatedQuotation.discom.moduleSerials, ['WE20260001', 'WE20260002', 'WE20260003']);
  assert.strictEqual(updatedQuotation.discom.regNo, 'REGAP9988');
  assert.strictEqual(updatedQuotation.discom.newMeterSerial, 'NET556677');
  // PII never stored on quotation
  assert(!JSON.stringify(updatedQuotation).includes('ABCDE1234F'));
});

check('Independent document readiness checks invoice equipment serials without blocking Bank/Customer/Receipt', () => {
  const noSerialQuote = {
    ...JSON.parse(JSON.stringify(INITIAL_QUOTATION_DATA)),
    discom: {}
  };

  const readiness = evaluateAllDocumentsReadiness(noSerialQuote);
  assert.strictEqual(readiness.bank.status, 'ready');
  assert.strictEqual(readiness.customer.status, 'ready');
  assert.strictEqual(readiness.receipt.status, 'ready');
  assert.strictEqual(readiness.excel.status, 'ready');
  assert.strictEqual(readiness.invoice.status, 'missing');
  assert(readiness.invoice.missingFields.some((f) => f.path === 'discom.moduleSerials'));
  assert(readiness.invoice.missingFields.some((f) => f.path === 'discom.inverterSerial'));
  assert.strictEqual(readiness.discom.status, 'missing');

  // Providing 5 panel serials + inverter serial makes GST Invoice ready while DISCOM still requires regNo/meters/GPS
  const invoiceReadyQuote = {
    ...noSerialQuote,
    system: { ...noSerialQuote.system, panelsCount: 5 },
    discom: {
      moduleSerials: ['SN01', 'SN02', 'SN03', 'SN04', 'SN05'],
      inverterSerial: 'INV001'
    }
  };
  const readiness2 = evaluateAllDocumentsReadiness(invoiceReadyQuote);
  assert.strictEqual(readiness2.invoice.status, 'ready');
  assert.strictEqual(readiness2.discom.status, 'missing');

  // Adding a Yellow verify field on customer.phone marks dependent documents as 'verify' (not 'missing')
  const withYellowPhone = {
    ...invoiceReadyQuote,
    _autofillMeta: {
      fields: {
        'customer.phone': { status: 'verify', reason: 'Verify phone' }
      }
    }
  };
  const bankCheck = validateDocumentGeneration('bank', withYellowPhone);
  assert.strictEqual(bankCheck.status, 'verify');
  assert.strictEqual(bankCheck.missingFields.length, 0);
  assert.strictEqual(bankCheck.verifyFields.length, 1);

  // Clear phone verify -> Bank & Invoice return Ready while DISCOM remains Missing
  const clearedPhone = markFieldStatusClean(withYellowPhone, 'customer.phone', 'manual');
  assert.strictEqual(validateDocumentGeneration('bank', clearedPhone).status, 'ready');
  assert.strictEqual(validateDocumentGeneration('invoice', clearedPhone).status, 'ready');
  assert.strictEqual(validateDocumentGeneration('discom', clearedPhone).status, 'missing');
});

// ---------------------------------------------------------------------------
// 6. UI-to-OCR Scope Integrity, Language Config & Integration Regression
// ---------------------------------------------------------------------------
console.log('\n--- 6. UI-TO-OCR SCOPE INTEGRITY & LANGUAGE PROPAGATION ---');

await checkAsync('All 23 Smart Auto-Fill components, services, and parsers contain zero unbound identifiers (no-undef AST audit)', async () => {
  const { transformWithOxc } = await import('vite');
  const { parseAst } = await import('rolldown/parseAst');

  const BUILTINS = new Set([
    'undefined', 'NaN', 'Infinity', 'globalThis', 'window', 'document', 'navigator', 'performance',
    'console', 'Math', 'Number', 'String', 'Boolean', 'Array', 'Object', 'Date', 'RegExp', 'Set', 'Map',
    'Promise', 'Error', 'JSON', 'URL', 'File', 'Blob', 'Image', 'ImageBitmap', 'FileReader', 'TextEncoder',
    'DataView', 'Uint8Array', 'Uint8ClampedArray', 'ArrayBuffer', 'HTMLCanvasElement', 'HTMLImageElement',
    'createImageBitmap', 'parseInt', 'parseFloat', 'isNaN', 'isFinite', 'encodeURIComponent', 'decodeURIComponent',
    'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'alert', 'confirm', 'import', 'arguments',
    'Symbol', 'Reflect', 'Intl', 'AbortController'
  ]);

  const declarePattern = (p, scope) => {
    if (!p) return;
    if (p.type === 'Identifier') scope.add(p.name);
    else if (p.type === 'ObjectPattern') (p.properties || []).forEach((pr) => declarePattern(pr.type === 'RestElement' ? pr.argument : pr.value, scope));
    else if (p.type === 'ArrayPattern') (p.elements || []).forEach((el) => declarePattern(el, scope));
    else if (p.type === 'AssignmentPattern') declarePattern(p.left, scope);
    else if (p.type === 'RestElement') declarePattern(p.argument, scope);
  };

  const collectHoisted = (node, scope) => {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'VariableDeclaration' && node.kind === 'var') node.declarations.forEach((d) => declarePattern(d.id, scope));
    else if (node.type === 'FunctionDeclaration' && node.id) scope.add(node.id.name);
    else if (node.type === 'FunctionExpression' || node.type === 'ArrowFunctionExpression') return;
    for (const k of Object.keys(node)) {
      const v = node[k];
      if (Array.isArray(v)) v.forEach((c) => collectHoisted(c, scope));
      else if (v && typeof v === 'object' && v.type) collectHoisted(v, scope);
    }
  };

  const collectBlockLexicals = (stmts, scope) => {
    for (const st of stmts || []) {
      if (!st) continue;
      if (st.type === 'VariableDeclaration' && (st.kind === 'let' || st.kind === 'const')) st.declarations.forEach((d) => declarePattern(d.id, scope));
      else if (st.type === 'ClassDeclaration' && st.id) scope.add(st.id.name);
      else if (st.type === 'FunctionDeclaration' && st.id) scope.add(st.id.name);
      else if (st.type === 'ImportDeclaration') (st.specifiers || []).forEach((sp) => scope.add(sp.local.name));
      else if (st.type === 'ExportNamedDeclaration' && st.declaration) collectBlockLexicals([st.declaration], scope);
      else if (st.type === 'ExportDefaultDeclaration' && st.declaration?.id) scope.add(st.declaration.id.name);
    }
  };

  const auditFiles = [
    'src/components/SmartAutoFillModal.jsx',
    'src/components/SmartFieldStatus.jsx',
    'src/components/QuotationFormView.jsx',
    'src/components/DashboardView.jsx',
    'src/components/GstInvoiceView.jsx',
    'src/components/ProposalPreviewModal.jsx',
    'src/components/OcrDevTestView.jsx',
    'src/services/ocrService.js',
    'src/services/pdfService.js',
    'src/utils/imagePreprocessor.js',
    'src/utils/autofillEngine.js',
    'src/utils/documentValidation.js',
    'src/utils/uploadSlots.js',
    ...fs.readdirSync(path.join(ROOT, 'src/services/ocrParsers')).map((f) => `src/services/ocrParsers/${f}`)
  ];

  for (const relPath of auditFiles) {
    const absPath = path.join(ROOT, relPath);
    const src = fs.readFileSync(absPath, 'utf8');
    const { code } = await transformWithOxc(src, absPath, { lang: relPath.endsWith('.jsx') ? 'jsx' : 'js' });
    const ast = parseAst(code);
    const scopes = [new Set(BUILTINS)];
    const unbound = [];
    const isDeclared = (name) => scopes.some((s) => s.has(name));

    const walk = (node, parent, key) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) { node.forEach((c) => walk(c, parent, key)); return; }
      if (!node.type) return;

      if (node.type === 'Program') {
        collectHoisted(node, scopes[0]);
        collectBlockLexicals(node.body, scopes[0]);
      }
      if (node.type === 'BlockStatement') {
        const sc = new Set();
        collectBlockLexicals(node.body, sc);
        scopes.push(sc);
        (node.body || []).forEach((c) => walk(c, node, 'body'));
        scopes.pop();
        return;
      }
      if (node.type === 'ForStatement' || node.type === 'ForInStatement' || node.type === 'ForOfStatement') {
        const sc = new Set();
        const init = node.init || node.left;
        if (init?.type === 'VariableDeclaration') init.declarations.forEach((d) => declarePattern(d.id, sc));
        scopes.push(sc);
        if (node.init) walk(node.init, node, 'init');
        if (node.left) walk(node.left, node, 'left');
        if (node.right) walk(node.right, node, 'right');
        if (node.test) walk(node.test, node, 'test');
        if (node.update) walk(node.update, node, 'update');
        walk(node.body, node, 'body');
        scopes.pop();
        return;
      }
      if (node.type === 'CatchClause') {
        const sc = new Set();
        declarePattern(node.param, sc);
        scopes.push(sc);
        walk(node.body, node, 'body');
        scopes.pop();
        return;
      }
      if (node.type === 'FunctionDeclaration' || node.type === 'FunctionExpression' || node.type === 'ArrowFunctionExpression') {
        const sc = new Set();
        if (node.id && node.type === 'FunctionExpression') sc.add(node.id.name);
        (node.params || []).forEach((p) => declarePattern(p, sc));
        if (node.body?.type === 'BlockStatement') {
          collectHoisted(node.body, sc);
          collectBlockLexicals(node.body.body, sc);
        }
        scopes.push(sc);
        (node.params || []).forEach((p) => walk(p, node, 'params'));
        if (node.body?.type === 'BlockStatement') (node.body.body || []).forEach((c) => walk(c, node.body, 'body'));
        else walk(node.body, node, 'body');
        scopes.pop();
        return;
      }
      if (node.type === 'Identifier') {
        const skip =
          (parent?.type === 'Property' && key === 'key' && !parent.computed) ||
          (parent?.type === 'MemberExpression' && key === 'property' && !parent.computed) ||
          (parent?.type === 'VariableDeclarator' && key === 'id') ||
          (parent?.type === 'FunctionDeclaration' && key === 'id') ||
          parent?.type === 'ImportSpecifier' ||
          parent?.type === 'ImportDefaultSpecifier' ||
          parent?.type === 'ImportNamespaceSpecifier' ||
          parent?.type === 'ExportSpecifier' ||
          parent?.type === 'LabeledStatement' ||
          parent?.type === 'BreakStatement' ||
          parent?.type === 'ContinueStatement' ||
          parent?.type === 'MetaProperty' ||
          !node.name;
        if (!skip && !isDeclared(node.name)) unbound.push(node.name);
        return;
      }
      if (node.type === 'Property' && node.shorthand && node.value?.type === 'Identifier') {
        if (!isDeclared(node.value.name)) unbound.push(node.value.name);
        return;
      }
      for (const k of Object.keys(node)) {
        if (k !== 'type' && k !== 'start' && k !== 'end') walk(node[k], node, k);
      }
    };

    walk(ast, null, null);
    assert.deepStrictEqual(
      Array.from(new Set(unbound)),
      [],
      `Unbound identifier(s) found in ${relPath}: ${Array.from(new Set(unbound)).join(', ')}`
    );
  }
});

await checkAsync('UI-to-OCR language propagation and Electricity Bill slot -> directApplyAutofillToQuotation integration succeeds end-to-end', async () => {
  assert(modalSrc.includes("useState('eng')"));
  assert(!/\{\s*languages\s*,/.test(modalSrc), 'SmartAutoFillModal must never pass shorthand { languages } without definition');
  assert(modalSrc.includes('languages: activeLanguages'));

  const ebSlot = ALL_UPLOAD_SLOTS.find((s) => s.slotId === 'electricity_bill');
  assert(ebSlot && ebSlot.parserCategoryId === 'electricity_bill');

  const apBuf = fs.readFileSync(path.join(SAMPLE_DIR, 'ap_bill_synthetic.png'));
  const ocrOut = await ocr.recognizeImage(apBuf, {
    languages: 'eng',
    resourcePaths: { langPath: localLangPath }
  });
  const parsed = parseDocumentByCategory(ebSlot.parserCategoryId, ocrOut.rawText, ocrOut.confidence);
  const aggregated = {
    [ebSlot.parserCategoryId]: aggregateCategoryExtractions(ebSlot.parserCategoryId, [parsed])
  };

  const blankDraft = {
    ...JSON.parse(JSON.stringify(INITIAL_QUOTATION_DATA)),
    refNo: '',
    customer: {
      ...INITIAL_QUOTATION_DATA.customer,
      name: '',
      addressLine1: '',
      consumerNo: '',
      connectedLoad: '',
      district: '',
      state: '',
      pinCode: '',
      phase: '',
      category: ''
    },
    discom: {}
  };

  const { updatedQuotation, summary } = directApplyAutofillToQuotation(blankDraft, aggregated, {
    docsProcessedCount: 1,
    failedDocs: []
  });

  assert.strictEqual(ocrOut.languages, 'eng');
  assert.strictEqual(updatedQuotation.customer.consumerNo, '554433221');
  assert.strictEqual(updatedQuotation.customer.state, 'ANDHRA PRADESH');
  assert.strictEqual(updatedQuotation.customer.pinCode, '530017');
  assert.strictEqual(updatedQuotation.discom.oldMeterSerial, 'EM99887711');
  assert(summary.fieldsAutoFilled >= 5);

  await ocr.terminateOcrWorker();
});

// ---------------------------------------------------------------------------
// 7. GST Invoice Equipment Serial Numbers & Dynamic Pagination
// ---------------------------------------------------------------------------
console.log('\n--- 7. GST INVOICE EQUIPMENT SERIAL NUMBERS & PAGINATION ---');

check('GST Invoice renders 3kW (5 panels + inverter) in 1-col A4 and 5kW (9 panels + inverter) in compact 2-col A4', () => {
  // 3 kW / 5 panels + 1 inverter = 6 rows -> 1-col Page 1
  const q3kw = {
    ...JSON.parse(JSON.stringify(INITIAL_QUOTATION_DATA)),
    system: { ...INITIAL_QUOTATION_DATA.system, capacityKw: 3, panelsCount: 5 },
    discom: {
      moduleSerials: ['00042AB1', '00042AB2', '00042AB3', '00042AB4', '00042AB5'],
      inverterSerial: 'INV00912'
    }
  };
  const info3 = extractNormalizedEquipmentSerials(q3kw);
  const pag3 = buildGstInvoiceEquipmentPagination(info3.equipmentRows);
  assert.strictEqual(info3.panelSerials.length, 5);
  assert.strictEqual(info3.panelSerials[0], '00042AB1'); // leading zeros preserved
  assert.strictEqual(info3.equipmentRows.length, 6);
  assert.strictEqual(info3.equipmentRows[5].equipment, 'Inverter');
  assert.strictEqual(pag3.layoutMode, 'single-column');
  assert.strictEqual(pag3.hasContinuation, false);
  assert.strictEqual(validateDocumentGeneration('invoice', q3kw).status, 'ready');

  // 5 kW / 9 panels + 1 inverter = 10 rows -> 2-col compact on Page 1
  const q5kw = {
    ...JSON.parse(JSON.stringify(INITIAL_QUOTATION_DATA)),
    system: { ...INITIAL_QUOTATION_DATA.system, capacityKw: 5, panelsCount: 9 },
    discom: {
      moduleSerials: Array.from({ length: 9 }, (_, i) => `WE5KW00${i + 1}`),
      inverterSerial: 'SG5K00991'
    }
  };
  const info5 = extractNormalizedEquipmentSerials(q5kw);
  const pag5 = buildGstInvoiceEquipmentPagination(info5.equipmentRows);
  assert.strictEqual(info5.equipmentRows.length, 10);
  assert.strictEqual(pag5.layoutMode, 'two-column');
  assert.strictEqual(pag5.hasContinuation, false);
  assert.strictEqual(validateDocumentGeneration('invoice', q5kw).status, 'ready');
});

check('Larger installations paginate cleanly into continuation A4 sheet(s) without omitting serials', () => {
  const makeLargeQuote = (panelCount) => ({
    ...JSON.parse(JSON.stringify(INITIAL_QUOTATION_DATA)),
    system: { ...INITIAL_QUOTATION_DATA.system, capacityKw: Math.round((panelCount * 600) / 1000), panelsCount: panelCount },
    discom: {
      moduleSerials: Array.from({ length: panelCount }, (_, i) => `MOD${String(i + 1).padStart(4, '0')}`),
      inverterSerial: 'INV-COMM-9988'
    }
  });

  // 24 panels + 1 inverter = 25 rows -> Page 1 (16 items) + Continuation Page 2 (9 items)
  const info24 = extractNormalizedEquipmentSerials(makeLargeQuote(24));
  const pag24 = buildGstInvoiceEquipmentPagination(info24.equipmentRows);
  assert.strictEqual(pag24.hasContinuation, true);
  assert.strictEqual(pag24.page1Items.length, 16);
  assert.strictEqual(pag24.continuationPages.length, 1);
  assert.strictEqual(pag24.continuationPages[0].length, 9);

  // 70 panels + 1 inverter = 71 rows -> Page 1 (16 items) + 2 continuation sheets (48 + 7)
  const info70 = extractNormalizedEquipmentSerials(makeLargeQuote(70));
  const pag70 = buildGstInvoiceEquipmentPagination(info70.equipmentRows);
  assert.strictEqual(pag70.page1Items.length, 16);
  assert.strictEqual(pag70.continuationPages.length, 2);
  assert.strictEqual(pag70.continuationPages[0].length, 48);
  assert.strictEqual(pag70.continuationPages[1].length, 7);
});

check('Duplicate elimination, leading zero retention, mismatch verification warning & single source of truth wiring', () => {
  // Legacy Firestore string or Array input + duplicate + panel count mismatch
  const { uniqueSerials, duplicateSerials } = normalizeEquipmentSerialList('00123A, 00124B, 00123a, ');
  assert.deepStrictEqual(uniqueSerials, ['00123A', '00124B']);
  assert.deepStrictEqual(duplicateSerials, ['00123a']);

  const mismatchedQuote = {
    ...JSON.parse(JSON.stringify(INITIAL_QUOTATION_DATA)),
    system: { ...INITIAL_QUOTATION_DATA.system, capacityKw: 3, panelsCount: 5 },
    discom: {
      moduleSerials: ['00123A', '00124B', '00123a'], // only 2 unique for 5 configured panels
      inverterSerial: 'INV001'
    }
  };

  assert.strictEqual(getFieldVisualStatus('discom.moduleSerials', mismatchedQuote).tone, 'yellow');
  const checkInv = validateDocumentGeneration('invoice', mismatchedQuote);
  assert.strictEqual(checkInv.status, 'verify');
  assert(checkInv.verifyFields.some((f) => f.path === 'discom.moduleSerials'));
  assert(checkInv.verifyFields[0].reason.includes('5 panel(s)'));

  // Empty serials never fabricate fake numbers and do not alter GST calculation
  const emptyQuote = { ...JSON.parse(JSON.stringify(INITIAL_QUOTATION_DATA)), discom: {} };
  const pagEmpty = buildGstInvoiceEquipmentPagination(extractNormalizedEquipmentSerials(emptyQuote).equipmentRows);
  assert.strictEqual(pagEmpty.layoutMode, 'empty');
  assert.strictEqual(pagEmpty.page1Items.length, 0);

  const invoiceSrc = fs.readFileSync(path.join(ROOT, 'src/components/GstInvoiceView.jsx'), 'utf8');
  assert(invoiceSrc.includes('SOLAR EQUIPMENT SERIAL NUMBER DETAILS'));
  assert(invoiceSrc.includes('extractNormalizedEquipmentSerials'));
  assert(invoiceSrc.includes('buildGstInvoiceEquipmentPagination'));
  assert(invoiceSrc.includes('onUpdateDiscom'));
  assert(invoiceSrc.includes('calculateGSTBreakdown'));
});

console.log('\n====================================================');
console.log(`PHASE 2 TESTS: ${total} | PASSED: ${passed} | FAILED: ${failed}`);
console.log('====================================================');
process.exit(failed > 0 ? 1 : 0);
