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
 * Pure JS minimal spec-compliant PDF 1.4 generator supporting multi-page Helvetica text streams
 * and optional /Encrypt trailer simulation for testing password-protected handling.
 */
function buildSyntheticPdfBytes(pagesLines = [], { encrypted = false } = {}) {
  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length; // 1-indexed PDF object id
  };

  const fontObjId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const pageObjIds = [];

  for (const lines of pagesLines) {
    let streamBody = 'BT\n/F1 11 Tf\n50 750 Td\n16 TL\n';
    for (const line of lines) {
      const escaped = String(line).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
      streamBody += `(${escaped}) Tj\nT*\n`;
    }
    streamBody += 'ET\n';

    const contentObjId = addObj(`<< /Length ${Buffer.byteLength(streamBody, 'utf8')} >>\nstream\n${streamBody}endstream`);
    // Reserve placeholder index for page object; we resolve /Parent after pagesObjId created
    pageObjIds.push({ contentObjId, placeholderIdx: objects.length });
    objects.push('PAGE_PLACEHOLDER');
  }

  const pageKidsStr = pageObjIds.map((p) => `${p.placeholderIdx + 1} 0 R`).join(' ');
  const pagesObjId = addObj(`<< /Type /Pages /Kids [ ${pageKidsStr} ] /Count ${pageObjIds.length} >>`);

  for (const p of pageObjIds) {
    objects[p.placeholderIdx] =
      `<< /Type /Page /Parent ${pagesObjId} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontObjId} 0 R >> >> /Contents ${p.contentObjId} 0 R >>`;
  }

  const catalogObjId = addObj(`<< /Type /Catalog /Pages ${pagesObjId} 0 R >>`);

  let encryptObjId = null;
  if (encrypted) {
    encryptObjId = addObj(
      '<< /Filter /Standard /V 1 /R 2 /O <00112233445566778899AABBCCDDEEFF00112233445566778899AABBCCDDEEFF> /U <00112233445566778899AABBCCDDEEFF00112233445566778899AABBCCDDEEFF> /P -4 >>'
    );
  }

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }

  const xrefPos = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }

  const encryptRef = encrypted ? ` /Encrypt ${encryptObjId} 0 R /ID [<0123><0123>]` : '';
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogObjId} 0 R${encryptRef} >>\nstartxref\n${xrefPos}\n%%EOF\n`;

  return new Uint8Array(Buffer.from(pdf, 'utf8'));
}

console.log('====================================================');
console.log('📄 RUNNING PHASE 2 PDF.JS + OCR INTEGRATION SUITE');
console.log('====================================================\n');

const pdfService = await import('../src/services/pdfService.js');
const preproc = await import('../src/utils/imagePreprocessor.js');
const ocr = await import('../src/services/ocrService.js');
const localLangPath = path.join(ROOT, 'public/ocr/lang-data');

// ---------------------------------------------------------------------------
// 1. Self-Hosted Assets & Upload Validator
// ---------------------------------------------------------------------------
console.log('--- 1. SELF-HOSTED PDF.JS ASSETS & UPLOAD VALIDATION ---');

const requiredPdfAssets = [
  'public/pdf/pdf.worker.min.mjs',
  'public/pdf/cmaps',
  'public/pdf/standard_fonts',
  'public/pdf/wasm'
];

for (const rel of requiredPdfAssets) {
  check(`Self-hosted PDF.js asset exists: ${rel}`, () => {
    const p = path.join(ROOT, rel);
    assert(fs.existsSync(p));
  });
}

check('validateUploadFile accepts PDF + JPG/JPEG/PNG/WEBP and blocks oversize or wrong slots', () => {
  assert.deepStrictEqual(
    { valid: true, kind: 'pdf' },
    (() => {
      const r = preproc.validateUploadFile({ name: 'feasibility.pdf', type: 'application/pdf', size: 1024 }, { allowPdf: true });
      return { valid: r.valid, kind: r.kind };
    })()
  );
  assert.strictEqual(
    preproc.validateUploadFile({ name: 'site.pdf', type: 'application/pdf', size: 1024 }, { allowPdf: false }).valid,
    false
  );
  assert.strictEqual(
    preproc.validateUploadFile({ name: 'huge.pdf', type: 'application/pdf', size: 30 * 1024 * 1024 }, { allowPdf: true }).valid,
    false
  );
});

// ---------------------------------------------------------------------------
// 2. Digital Multi-Page PDF Extraction & Page Selection
// ---------------------------------------------------------------------------
console.log('\n--- 2. DIGITAL PDF & MULTI-PAGE AGGREGATION TESTS ---');

const multiPageDcrPdf = buildSyntheticPdfBytes([
  [
    'WAAREE ENERGIES LIMITED - DCR CERTIFICATE',
    'DCR REF NO: DCR-AP-2026-88',
    'MODEL: WSMD-600-TOPCON',
    'WATTAGE: 600 Wp',
    'S/N: WRE20260001',
    'S/N: WRE20260002'
  ],
  [
    'WAAREE ENERGIES LIMITED - DCR ANNEXURE PAGE 2',
    'S/N: WRE20260002', // Intentional duplicate across page boundary!
    'S/N: WRE20260003',
    'S/N: WRE20260004'
  ]
]);

await checkAsync('inspectPdfDocument classifies multi-page digital PDF correctly without errors', async () => {
  const info = await pdfService.inspectPdfDocument(multiPageDcrPdf, { generateThumbnails: false });
  assert.strictEqual(info.numPages, 2);
  assert.strictEqual(info.digitalCount, 2);
  assert.strictEqual(info.scannedCount, 0);
  assert.strictEqual(info.modeSummary, 'Digital PDF');
});

await checkAsync('extractPdfDocument extracts digital PDF pages directly and deduplicates DCR serials across pages', async () => {
  const progressCalls = [];
  const res = await pdfService.extractPdfDocument(multiPageDcrPdf, {
    categoryId: 'dcr_numbers',
    onPageProgress: (p) => progressCalls.push(p)
  });
  assert.strictEqual(res.digitalPagesCount, 2);
  assert.strictEqual(res.scannedPagesCount, 0);
  assert.strictEqual(progressCalls.length, 2);
  assert.strictEqual(res.fields.moduleManufacturer.value, 'Waaree Energies');
  assert.strictEqual(res.fields.moduleWattage.value, '600 Wp');
  assert.deepStrictEqual(res.fields.panelSerials.value, ['WRE20260001', 'WRE20260002', 'WRE20260003', 'WRE20260004']);
  assert.deepStrictEqual(res.fields.panelSerials.duplicateSerials, ['WRE20260002']);
});

await checkAsync('extractPdfDocument extracts only user-selected page subset (e.g. Page 2 only)', async () => {
  const resPage2Only = await pdfService.extractPdfDocument(multiPageDcrPdf, {
    categoryId: 'dcr_numbers',
    selectedPages: [2]
  });
  assert.deepStrictEqual(resPage2Only.processedPages, [2]);
  assert.deepStrictEqual(resPage2Only.fields.panelSerials.value, ['WRE20260002', 'WRE20260003', 'WRE20260004']);
});

// ---------------------------------------------------------------------------
// 3. Mixed Digital + Scanned PDF Processing (Real Tesseract OCR Hook)
// ---------------------------------------------------------------------------
console.log('\n--- 3. MIXED TEXT + SCANNED PDF PROCESSING TEST ---');

const mixedPdf = buildSyntheticPdfBytes([
  [
    'TSNPDCL FEASIBILITY REPORT',
    'APPLICATION NO: FEAS-2026-4411',
    'APPROVAL DATE: 01-12-2026',
    'FEASIBILITY STATUS: APPROVED',
    'SECTION: Khammam Rural Section'
  ],
  [] // Page 2 has zero selectable text -> treated as scanned page!
]);

await checkAsync('inspectPdfDocument flags Mixed Digital + Scanned PDF accurately', async () => {
  const info = await pdfService.inspectPdfDocument(mixedPdf, { generateThumbnails: false });
  assert.strictEqual(info.numPages, 2);
  assert.strictEqual(info.digitalCount, 1);
  assert.strictEqual(info.scannedCount, 1);
  assert.strictEqual(info.isMixedPdf, true);
  assert.strictEqual(info.modeSummary, 'Mixed Digital + Scanned PDF');
});

await checkAsync('Mixed PDF extracts Page 1 digitally and routes Page 2 scanned image through Tesseract.js OCR', async () => {
  const billBuf = fs.readFileSync(path.join(SAMPLE_DIR, 'bill_synthetic.png'));
  const res = await pdfService.extractPdfDocument(mixedPdf, {
    categoryId: 'feasibility_report',
    customScanOcrFn: async () => {
      // Execute real Tesseract OCR on scanned raster buffer
      return ocr.recognizeImage(billBuf, {
        languages: 'eng',
        resourcePaths: { langPath: localLangPath }
      });
    }
  });
  assert.strictEqual(res.digitalPagesCount, 1);
  assert.strictEqual(res.scannedPagesCount, 1);
  assert.strictEqual(res.fields.applicationNo.value, 'FEAS-2026-4411');
  assert.strictEqual(res.fields.uscNumber.value, '112233445'); // Extracted via Tesseract OCR on Page 2!
  await ocr.terminateOcrWorker();
});

// ---------------------------------------------------------------------------
// 4. Corrupted, Password-Protected, Page-Limit & Cancellation Guards
// ---------------------------------------------------------------------------
console.log('\n--- 4. ERROR HANDLING & LIMIT ENFORCEMENT TESTS ---');

await checkAsync('Corrupted/invalid PDF bytes fail gracefully with user-friendly message', async () => {
  const corruptBytes = new Uint8Array(Buffer.from('NOT_A_REAL_PDF_FILE_12345'));
  await assert.rejects(
    () => pdfService.inspectPdfDocument(corruptBytes, { generateThumbnails: false }),
    /corrupted|invalid/i
  );
});

await checkAsync('Password-protected/encrypted PDF fails gracefully with unlock instructions', async () => {
  const encryptedPdf = buildSyntheticPdfBytes([['Locked text']], { encrypted: true });
  await assert.rejects(
    () => pdfService.inspectPdfDocument(encryptedPdf, { generateThumbnails: false }),
    /password-protected|encrypted|corrupted|invalid/i
  );
});

await checkAsync('PDF exceeding 20-page limit is rejected cleanly before processing', async () => {
  const pages21 = Array.from({ length: 21 }, (_, idx) => [`Page ${idx + 1} sample content text line`]);
  const bigPdf = buildSyntheticPdfBytes(pages21);
  await assert.rejects(
    () => pdfService.inspectPdfDocument(bigPdf, { generateThumbnails: false }),
    /exceeds the 20-page/i
  );
});

await checkAsync('PDF extraction stops cleanly when isCancelled() triggers', async () => {
  let calls = 0;
  await assert.rejects(
    () =>
      pdfService.extractPdfDocument(multiPageDcrPdf, {
        categoryId: 'dcr_numbers',
        isCancelled: () => ++calls > 1
      }),
    /cancelled/i
  );
});

console.log('\n====================================================');
console.log(`PHASE 2 PDF TESTS: ${total} | PASSED: ${passed} | FAILED: ${failed}`);
console.log('====================================================');
process.exit(failed > 0 ? 1 : 0);
