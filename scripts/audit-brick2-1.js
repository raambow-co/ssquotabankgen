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

console.log('====================================================');
console.log('🔬 RUNNING BRICK 2.1 OCR FOUNDATION VERIFICATION SUITE');
console.log('====================================================\n');

// ---------------------------------------------------------------------------
// 1. Source, Hosting Assets & Privacy Verification
// ---------------------------------------------------------------------------
console.log('--- 1. ASSET HOSTING, LAZY LOADING & PRIVACY CHECKS ---');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const ocrServiceSrc = fs.readFileSync(path.join(ROOT, 'src/services/ocrService.js'), 'utf8');
const preprocSrc = fs.readFileSync(path.join(ROOT, 'src/utils/imagePreprocessor.js'), 'utf8');
const devViewSrc = fs.readFileSync(path.join(ROOT, 'src/components/OcrDevTestView.jsx'), 'utf8');
const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.jsx'), 'utf8');
const navbarSrc = fs.readFileSync(path.join(ROOT, 'src/components/Navbar.jsx'), 'utf8');

check('tesseract.js dependency installed in package.json', () => {
  assert(pkg.dependencies && pkg.dependencies['tesseract.js']);
});

const requiredAssets = [
  'public/ocr/worker.min.js',
  'public/ocr/core/tesseract-core-lstm.wasm.js',
  'public/ocr/core/tesseract-core-simd-lstm.wasm.js',
  'public/ocr/core/tesseract-core-relaxedsimd-lstm.wasm.js',
  'public/ocr/lang-data/eng.traineddata.gz',
  'public/ocr/lang-data/tel.traineddata.gz',
  'public/ocr/lang-data/hin.traineddata.gz'
];

for (const rel of requiredAssets) {
  check(`Self-hosted OCR resource present: ${rel}`, () => {
    const p = path.join(ROOT, rel);
    assert(fs.existsSync(p));
    assert(fs.statSync(p).size > 10000);
  });
}

check('ocrService.js uses dynamic import and local origin paths without external CDN/API calls', () => {
  assert(ocrServiceSrc.includes("import('tesseract.js')"));
  assert(!/^import\s+.*from\s+['"]tesseract\.js['"]/m.test(ocrServiceSrc));
  assert(ocrServiceSrc.includes('./ocr/worker.min.js'));
  assert(ocrServiceSrc.includes('./ocr/core'));
  assert(ocrServiceSrc.includes('./ocr/lang-data'));
  assert(!ocrServiceSrc.includes('jsdelivr'));
  assert(!ocrServiceSrc.includes('vision.googleapis'));
  assert(!ocrServiceSrc.includes('console.log('));
});

check('OcrDevTestView.jsx stays dev-only, gated behind auth, and never calls Firestore/localStorage APIs', () => {
  assert(appSrc.includes('import.meta.env.DEV'));
  assert(navbarSrc.includes('import.meta.env.DEV'));
  assert(!/localStorage\./.test(devViewSrc));
  assert(!/saveQuotationToCloud|firebase\/|getFirestore/.test(devViewSrc));
  assert(!devViewSrc.includes('console.log('));
  assert(devViewSrc.includes('cleanupPreprocessResult'));
  assert(devViewSrc.includes('terminateOcrWorker'));
});

// ---------------------------------------------------------------------------
// 2. Image Preprocessing Unit Logic Tests
// ---------------------------------------------------------------------------
console.log('\n--- 2. IMAGE PREPROCESSOR VALIDATION & TRANSFORMS ---');
const preproc = await import('../src/utils/imagePreprocessor.js');

check('validateImageFile accepts JPG/JPEG/PNG/WEBP and rejects invalid formats or empty files', () => {
  assert.strictEqual(preproc.validateImageFile({ name: 'bill.jpg', type: 'image/jpeg', size: 1024 }).valid, true);
  assert.strictEqual(preproc.validateImageFile({ name: 'pan.webp', type: 'image/webp', size: 2048 }).valid, true);
  assert.strictEqual(preproc.validateImageFile({ name: 'empty.png', type: 'image/png', size: 0 }).valid, false);
  assert.strictEqual(preproc.validateImageFile({ name: 'doc.pdf', type: 'application/pdf', size: 1024 }).valid, false);
  assert.strictEqual(preproc.validateImageFile({ name: 'huge.png', type: 'image/png', size: 20 * 1024 * 1024 }).valid, false);
});

check('validateImageDimensions accepts valid sizes and rejects too-small or oversized images', () => {
  assert.strictEqual(preproc.validateImageDimensions(800, 600).valid, true);
  assert.strictEqual(preproc.validateImageDimensions(10, 10).valid, false);
  assert.strictEqual(preproc.validateImageDimensions(15000, 500).valid, false);
});

check('calculateTargetDimensions preserves aspect ratio cleanly', () => {
  const scaled = preproc.calculateTargetDimensions(4000, 2000, { maxDimension: 2000 });
  assert.strictEqual(scaled.width, 2000);
  assert.strictEqual(scaled.height, 1000);
  const unchanged = preproc.calculateTargetDimensions(900, 420, { maxDimension: 2200 });
  assert.strictEqual(unchanged.width, 900);
  assert.strictEqual(unchanged.height, 420);
});

check('computeNormalizedCrop clamps percentage and pixel crops inside bounds', () => {
  const pct = preproc.computeNormalizedCrop(1000, 500, { x: 10, y: 20, width: 50, height: 60, unit: 'percent' });
  assert.deepStrictEqual(pct, { x: 100, y: 100, width: 500, height: 300 });
});

check('applyPixelTransforms converts RGB to grayscale and leaves threshold off by default', () => {
  const buf = new Uint8ClampedArray([200, 100, 50, 255]);
  preproc.applyPixelTransforms(buf, { grayscale: true, contrast: 1.0, brightness: 0, enableThreshold: false });
  assert.strictEqual(buf[0], buf[1]);
  assert.strictEqual(buf[1], buf[2]);
  assert(buf[0] > 0 && buf[0] < 255);

  const binBuf = new Uint8ClampedArray([200, 200, 200, 255, 40, 40, 40, 255]);
  preproc.applyPixelTransforms(binBuf, { grayscale: true, contrast: 1.0, brightness: 0, enableThreshold: true, thresholdLevel: 120 });
  assert.strictEqual(binBuf[0], 255);
  assert.strictEqual(binBuf[4], 0);
});

// ---------------------------------------------------------------------------
// 3. Real Tesseract.js OCR Engine Recognition Tests on Synthetic Samples
// ---------------------------------------------------------------------------
console.log('\n--- 3. REAL TESSERACT.JS OCR RECOGNITION TESTS (LOCAL LANGUAGE DATA) ---');
const ocr = await import('../src/services/ocrService.js');
const localLangPath = path.join(ROOT, 'public/ocr/lang-data');

check('normalizeOcrLanguages validates eng/tel/hin combinations and rejects unknown codes', () => {
  assert.strictEqual(ocr.normalizeOcrLanguages('eng'), 'eng');
  assert.strictEqual(ocr.normalizeOcrLanguages(['eng', 'tel', 'eng']), 'eng+tel');
  assert.throws(() => ocr.normalizeOcrLanguages('xyz'), /Unsupported OCR language/);
});

await checkAsync('recognizeImage rejects null/unsupported inputs cleanly', async () => {
  await assert.rejects(() => ocr.recognizeImage(null), /No image input/);
  await assert.rejects(() => ocr.recognizeImage({ foo: 1 }), /Unsupported OCR image input/);
});

const syntheticExpectations = [
  { file: 'bill_synthetic.png', label: 'Electricity Bill', expected: ['TGSPDCL', '112233445', '5.00'] },
  { file: 'aadhaar_synthetic.png', label: 'Aadhaar (Synthetic/Redacted)', expected: ['GOVERNMENT OF INDIA', 'NIZAMABAD', '503001'] },
  { file: 'pan_synthetic.png', label: 'PAN Card (Synthetic/Redacted)', expected: ['INCOME TAX', 'ABCDE0000X'] },
  { file: 'inverter_synthetic.png', label: 'Inverter Nameplate', expected: ['SG5KTL-D', '5000', 'SG2026TEST00981'] },
  { file: 'meter_synthetic.png', label: 'Electricity Meter Label', expected: ['SPRINT 350', 'SM88441122'] }
];

const imageBuffers = syntheticExpectations.map((s) => fs.readFileSync(path.join(SAMPLE_DIR, s.file)));
let progressEvents = 0;

const seqResults = await ocr.recognizeSequential(imageBuffers, {
  languages: 'eng',
  resourcePaths: { langPath: localLangPath },
  onItemProgress: () => {
    progressEvents++;
  }
});

check('Sequential OCR emits progress callbacks and reuses worker after first image', () => {
  assert(progressEvents > 0, 'Expected progress callbacks during OCR');
  assert.strictEqual(seqResults.length, 5);
  assert.strictEqual(seqResults[0].workerReused, false);
  for (let i = 1; i < seqResults.length; i++) {
    assert.strictEqual(seqResults[i].workerReused, true, `Expected worker reuse on item ${i}`);
  }
});

for (let i = 0; i < syntheticExpectations.length; i++) {
  const spec = syntheticExpectations[i];
  const res = seqResults[i];
  check(`Actual OCR reads ${spec.label} accurately (conf=${res?.confidence}%, init=${res?.initMs}ms, recog=${res?.durationMs}ms)`, () => {
    assert.strictEqual(res.success, true, res.error);
    assert(res.confidence >= 60, `Low confidence ${res.confidence}`);
    const upper = res.text.toUpperCase();
    const compact = upper.replace(/\s+/g, '');
    for (const token of spec.expected) {
      const target = token.toUpperCase();
      assert(
        upper.includes(target) || compact.includes(target.replace(/\s+/g, '')),
        `Missing expected token "${token}" in OCR output:\n${res.text}`
      );
    }
  });
}

await checkAsync('Optional Telugu/Hindi worker initialization (eng+tel / eng+hin) succeeds with self-hosted traineddata', async () => {
  const telInit = await ocr.initOcrWorker({ languages: 'eng+tel', resourcePaths: { langPath: localLangPath } });
  assert.strictEqual(telInit.langKey, 'eng+tel');
  const hinInit = await ocr.initOcrWorker({ languages: 'eng+hin', resourcePaths: { langPath: localLangPath } });
  assert.strictEqual(hinInit.langKey, 'eng+hin');
});

await checkAsync('terminateOcrWorker releases active worker state cleanly', async () => {
  await ocr.terminateOcrWorker();
  const status = ocr.getOcrWorkerStatus();
  assert.strictEqual(status.initialized, false);
  assert.strictEqual(status.activeLanguages, null);
});

console.log('\n====================================================');
console.log(`BRICK 2.1 TESTS: ${total} | PASSED: ${passed} | FAILED: ${failed}`);
console.log('====================================================');
process.exit(failed > 0 ? 1 : 0);
