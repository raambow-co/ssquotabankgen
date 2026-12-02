# BRICK 2.1 — LOCAL OCR ENGINE & IMAGE PREPROCESSING REPORT

**Project:** Srimaan Solar Quotation Generator  
**Phase:** Phase 2 — Smart Document Auto-Fill (Brick 2.1 Foundation Only)  
**OCR Engine:** Local In-Browser `tesseract.js` (`^7.0.0`)  
**Status:** Brick 2.1 implementation, self-hosted assets, synthetic OCR tests, regression suites, and production build complete. Document-specific parsing (Brick 2.2) and QuotationFormView integration (Brick 2.4) have **not** started.

---

## 1. Files Created & Modified

### Created Files
- `src/services/ocrService.js` — Lazy-loaded local Tesseract.js OCR worker service (`initOcrWorker`, `recognizeImage`, `recognizeSequential`, `terminateOcrWorker`, `normalizeOcrLanguages`, `getOcrWorkerStatus`).
- `src/utils/imagePreprocessor.js` — Browser Canvas API preprocessing utilities (`validateImageFile`, `validateImageDimensions`, `calculateTargetDimensions`, `computeNormalizedCrop`, `applyPixelTransforms`, `loadAndValidateImage`, `preprocessImage`, `cleanupPreprocessResult`).
- `src/components/OcrDevTestView.jsx` — Development-only OCR testing interface (`OCR Lab (Dev)`) with side-by-side original vs. preprocessed preview, separate OCR triggers, progress meter, raw text/confidence/duration metrics, and memory cleanup.
- `public/ocr/` — Self-hosted Tesseract worker, LSTM WASM cores, and compressed language models (`eng`, `tel`, `hin`).
- `scripts/audit-brick2-1.js` — Automated Brick 2.1 verification suite covering asset presence, privacy checks, image preprocessing math/validation, and real Tesseract.js OCR tests on 5 synthetic document images.
- `BRICK_2_1_OCR_FOUNDATION_REPORT.md` — This verification report.

### Modified Files
- `package.json` & `package-lock.json` — Added runtime dependency `tesseract.js` (`^7.0.0`) and dev dependencies `@tesseract.js-data/eng` (`1.0.0`), `@tesseract.js-data/tel` (`1.0.0`), and `@tesseract.js-data/hin` (`1.0.0`).
- `src/App.jsx` — Added `import.meta.env.DEV`-gated lazy route (`currentView === 'ocr-dev'`) inside authenticated `AppContent`.
- `src/components/Navbar.jsx` — Added `import.meta.env.DEV`-gated `"OCR Lab (Dev)"` button (dead-code eliminated from production builds).

*(Note: Quotation form state, calculation engine, `customerSync`, Firebase config, `firestore.rules`, and all 5 document print/export templates were left untouched.)*

---

## 2. Installed Tesseract.js Version

- **`tesseract.js`:** `7.0.0` (uses `tesseract.js-core` `^7.0.0`)
- **Language Model Packages (`devDependencies`, copied to `public/ocr/lang-data/`):**
  - `@tesseract.js-data/eng`: `1.0.0` (`4.0.0_best_int`)
  - `@tesseract.js-data/tel`: `1.0.0` (`4.0.0_best_int`)
  - `@tesseract.js-data/hin`: `1.0.0` (`4.0.0_best_int`)

---

## 3. OCR Architecture (`src/services/ocrService.js`)

- **Lazy Loading:** `tesseract.js` is imported dynamically (`import('tesseract.js')`) only when `initOcrWorker` / `recognizeImage` is invoked, avoiding startup overhead.
- **Same-Origin Execution:** In browser environments (`typeof window !== 'undefined'`), `createWorker` uses same-origin paths (`./ocr/worker.min.js`, `./ocr/core`, `./ocr/lang-data`) with `workerBlobURL: false`, `gzip: true`, and IndexedDB caching (`cacheMethod: 'write'`), preventing external CDN requests (`jsdelivr.net`).
- **Languages Supported:** `eng` (default), plus optional `tel` (Telugu) and `hin` (Hindi), including combined language strings such as `eng+tel` and `eng+hin`.
- **Worker Reuse & Switching:** Active worker and language key are cached cleanly; matching language requests reuse the initialized worker (`workerReused: true`), while switching languages terminates the previous worker before creating the replacement.
- **Sequential Multi-Image Queue:** All calls to `recognizeImage` and `recognizeSequential` serialize through a module-level promise queue (`sequentialQueue`) so multiple images share one worker without race conditions.
- **Lifecycle & Cleanup:** `terminateOcrWorker()` shuts down the Web Worker / WASM runtime and resets cached worker references.

---

## 4. Image Preprocessing Capabilities (`src/utils/imagePreprocessor.js`)

Implemented purely with browser Canvas APIs and `createImageBitmap` / `HTMLImageElement`:
- **Format, Size & Decode Validation:** Allows `.jpg`, `.jpeg`, `.png`, `.webp` up to `15 MB`; rejects 0-byte, corrupt/un-decodable, `< 32x32 px`, and `> 10000 px` inputs.
- **Orientation Correction:** Uses `createImageBitmap(file, { imageOrientation: 'from-image' })` where supported by the browser, with `HTMLImageElement` fallback.
- **Preservation Guarantee:** Original image URL (`originalUrl`) is preserved alongside `preprocessedUrl` so OCR can be evaluated on both original and processed versions independently.
- **Non-Destructive Controls:** Aspect-preserving resize (`maxDimension: 2200` default), percentage/pixel crop clamping, manual rotation (`0°/90°/180°/270°`), brightness adjustment, gentle contrast (`1.18` default), grayscale luminance conversion (`0.299R + 0.587G + 0.114B`), and optional binary thresholding (`enableThreshold: false` by default to prevent eroding small serial characters).
- **Resource Cleanup:** `cleanupPreprocessResult` revokes both `originalUrl` and `preprocessedUrl` object URLs, closes `ImageBitmap`, and zeroes intermediate Canvas dimensions (`width = 0; height = 0`).

---

## 5. Self-Hosted OCR Resource Sizes (`public/ocr/` → `dist/ocr/`)

Total self-hosted OCR asset footprint on disk: **`17 MB`** across 7 files:

| Asset | Purpose | Disk Size |
|---|---|---|
| `public/ocr/worker.min.js` | Tesseract Web Worker script | `112 KB` (`111,307 B`) |
| `public/ocr/core/tesseract-core-lstm.wasm.js` | Baseline LSTM WASM core | `3.7 MB` |
| `public/ocr/core/tesseract-core-simd-lstm.wasm.js` | SIMD LSTM WASM core | `3.7 MB` |
| `public/ocr/core/tesseract-core-relaxedsimd-lstm.wasm.js` | Relaxed-SIMD LSTM WASM core | `3.7 MB` |
| `public/ocr/lang-data/eng.traineddata.gz` | English LSTM model (`4.0.0_best_int`) | `2.8 MB` |
| `public/ocr/lang-data/tel.traineddata.gz` | Telugu LSTM model (`4.0.0_best_int`) | `1.7 MB` |
| `public/ocr/lang-data/hin.traineddata.gz` | Hindi LSTM model (`4.0.0_best_int`) | `1.3 MB` |

On initial browser OCR usage (English), the client downloads only **1 worker (`112 KB`) + 1 matching WASM core (`3.7 MB`) + `eng.traineddata.gz` (`2.8 MB`) ≈ `6.6 MB`**, after which Tesseract's IndexedDB cache stores the traineddata locally.

---

## 6. Initial Loading & Average Recognition Times (Measured)

**Important Test Environment Distinction:** Live Chrome browser DevTools could not connect in this environment (`DevToolsActivePort` absent), so timings below were measured using **`node scripts/audit-brick2-1.js`** running actual `tesseract.js@7.0.0` WASM OCR against local files on disk (without HTTP transfer time):

- **Cold Worker Initialization (`initMs` in Node local FS):** **`110 ms`** (subsequent calls with worker reuse: **`0 ms`**). *(Note: first-run browser initialization will additionally include the one-time ~6.6 MB same-origin HTTP download depending on network speed.)*
- **Actual Recognition Durations across 5 Synthetic Documents:**
  - Electricity Bill: `168 ms`
  - Aadhaar (Synthetic/Redacted): `99 ms`
  - PAN Card (Synthetic/Redacted): `87 ms`
  - Inverter Nameplate: `103 ms`
  - Electricity Meter Label: `80 ms`
  - **Mean Recognition Time (reused worker):** **`107.4 ms`** per image (`900 × 420 px` crisp synthetic PNGs; real mobile photographs at higher resolutions typically take ~1–3 seconds depending on dimensions and CPU).

---

## 7. Actual Recognition Results (Synthetic / Redacted Test Samples)

Tested via `recognizeSequential()` in `scripts/audit-brick2-1.js` using programmatically generated clean PNG samples stored in the session scratch directory (never committed to Git):

| Sample Type | Mean Confidence | Recognition Status | Observed Output Behavior |
|---|---|---|---|
| **Electricity Bill** | `94%` | **Passed** | Extracted `TGSPDCL`, `112233445`, `5.00` accurately |
| **Aadhaar (Synthetic/Redacted)** | `94%` | **Passed** | Extracted `GOVERNMENT OF INDIA`, `NIZAMABAD`, `503001` accurately |
| **PAN Card (Synthetic/Redacted)** | `89%` | **Passed** | Extracted `INCOME TAX`, `ABCDE0000X` accurately |
| **Inverter Nameplate** | `89%` | **Passed (Normalized)** | Extracted `SG5KTL-D`, `5000`; extracted `SG2026TEST00981` with a whitespace split (`SG2026 TEST00981`) |
| **Electricity Meter Label** | `92%` | **Passed** | Extracted `SPRINT 350`, `SM88441122` accurately |

- **Key Diagnostic Takeaway for Brick 2.2:** Even on clean high-contrast typography, Tesseract split the alphanumeric transition in `SG2026TEST00981` into `SG2026 TEST00981`. Brick 2.2 regex extractors for serial numbers and USC/consumer numbers should normalize embedded spaces cleanly.

---

## 8. Privacy & Security Verification

Verified by source inspection (`scripts/audit-brick2-1.js`):
- `OcrDevTestView.jsx` contains **zero** calls to `localStorage`, Firebase Firestore, Firebase Storage, external HTTP OCR endpoints, or `console.log`.
- `ocrService.js` contains zero external CDN references, zero external API integrations, and zero `console.log` statements outputting document text.
- Clearing or unmounting `OcrDevTestView` calls `cleanupPreprocessResult()` (revoking `blob:` URLs) and `terminateOcrWorker()` (freeing worker memory), and no OCR data touches quotation form state.
- Synthetic test images were stored outside the Git repository in scratch space.

---

## 9. Hosting Compatibility & Dev-Only Isolation

- **Vercel & Firebase Hosting:** Verified `vite.config.js` (`base: './'`) and `npm run build` emit all 7 self-hosted OCR assets cleanly under `dist/ocr/` (`dist/ocr/worker.min.js`, `dist/ocr/core/`, `dist/ocr/lang-data/`), which are served directly as static files on both Vercel (`ssquotabankgen.vercel.app`) and Firebase Hosting (`srimaanquotationgen.web.app`).
- **Production UI Isolation:** Because `OcrDevTestView` and its `Navbar.jsx` trigger are strictly wrapped in `import.meta.env.DEV`, Vite dead-code elimination removes `OcrDevTestView`, `ocrService.js`, and `imagePreprocessor.js` from the production JS chunk (`dist/assets/index-Y5-gTPb4.js` stayed unchanged at `6,001.32 kB`). The testing interface is only accessible in local `npm run dev` **and** after authenticated login.

---

## 10. Standalone HTML Offline Limitations (`dist/Srimaan_Solar_Quotation_Generator.html`)

- **Important Limitation:** While all 7 OCR files live in `dist/ocr/`, `scripts/bundle-standalone.js` only inlines Vite CSS and JS into `dist/Srimaan_Solar_Quotation_Generator.html`. Web Workers (`new Worker('./ocr/worker.min.js')`) and `fetch('./ocr/lang-data/...')` are blocked by browser `file://` origin (`Origin: null`) security restrictions when opening a standalone `.html` file directly from disk.
- Consequently, **standalone `file://` execution does NOT support local OCR** unless served over `http://` or `https://` (`npm run dev`, `npm run preview`, Vercel, or Firebase Hosting).

---

## 11. Regression & Verification Test Results

Executed **after all final Brick 2.1 edits**:

| Command | Scope | Result |
|---|---|---|
| `node scripts/audit-brick2-1.js` | Assets, privacy checks, Canvas preprocessor logic/unit transforms + **real Tesseract.js OCR** across 5 synthetic documents + `eng+tel`/`eng+hin` init + worker reuse/termination | **25 / 25 PASSED** (`0` failed) |
| `node scripts/run-audits.js` | Calculation engine, GST formulas, INR formatting, assets, JSX imports, Firebase integration, USC export naming | **202 / 202 PASSED** (`0` failed) |
| `node scripts/audit-e2e.js` | End-to-end quotation flows, Bank vs Customer price isolation, GST, Receipt, DISCOM, Commercial subsidy=0, filenames | **12 / 12 SECTIONS PASSED** |
| `node scripts/audit-phase1.js` | Firestore rules checks, UID gating, `mergeQuotationsPreferNewer`, `quotationAdapter`, `customerSync`, `connectedLoad` isolation | **21 / 21 PASSED** (`0` failed) |
| `npm run build` | `vite build` (2,137 modules in `1.74s`) + `bundle-standalone.js` + `dist/ocr/` verification | **PASSED** (`dist/Srimaan_Solar_Quotation_Generator.html` generated) |

*(Clear distinction: `audit-brick2-1.js` Section 3 executes actual Tesseract.js WASM OCR in Node against 5 synthetic PNGs; Canvas DOM rendering (`HTMLCanvasElement.toBlob`, `createImageBitmap`) and live browser Web Worker execution in `OcrDevTestView.jsx` were verified via source/build checks and unit transform tests rather than a live Chrome browser session due to `DevToolsActivePort` unavailability.)*

---

## 12. Remaining Issues & Next Steps Before Brick 2.2

1. **Manual Interactive Browser Check (Recommended):** Run `npm run dev`, sign in locally, open **`OCR Lab (Dev)`** in the navbar, and test real smartphone photos (angled lighting, glare on meters/inverters, faded EB bills) with Contrast/Rotation/Threshold toggles before designing Brick 2.2 regex extractors.
2. **Real-Photo Accuracy Measurement:** Synthetic recognition averaged `91.6%` confidence, whereas real photos of thermal electricity bills, shiny metallic inverter labels, and plastic PAN/Aadhaar cards will have glare, perspective distortion, and mixed regional fonts. Collecting the recommended sample photos outside Git will guide Brick 2.2 normalization rules.
3. **Commit Pending Workspace Changes:** Brick 2.1 additions (`public/ocr/`, `src/services/ocrService.js`, `src/utils/imagePreprocessor.js`, `src/components/OcrDevTestView.jsx`, `scripts/audit-brick2-1.js`, `package.json`, etc.) remain uncommitted locally until you review and approve Brick 2.1.
