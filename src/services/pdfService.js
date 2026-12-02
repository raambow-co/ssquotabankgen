/**
 * Local Browser PDF Processing Service (Phase 2 — PDF.js Extension)
 * Handles digital PDFs (direct text extraction), scanned PDFs (Canvas -> Tesseract OCR),
 * mixed multi-page PDFs, page thumbnails, specific page selection, and encrypted/corrupted errors.
 * Runs 100% locally in-browser with self-hosted worker, CMaps, standard fonts, and WASM files.
 */

import { recognizeImage } from './ocrService.js';
import { applyPixelTransforms, calculateTargetDimensions } from '../utils/imagePreprocessor.js';
import { parseDocumentByCategory, aggregateCategoryExtractions } from './ocrParsers/index.js';

export const MAX_PDF_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB
export const MAX_PDF_PAGES_LIMIT = 20;
export const MIN_DIGITAL_TEXT_CHARS = 25;

let pdfjsLibPromise = null;

async function loadPdfJs() {
  if (!pdfjsLibPromise) {
    const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';
    pdfjsLibPromise = (async () => {
      if (isBrowser) {
        const mod = await import('pdfjs-dist');
        if (mod.GlobalWorkerOptions) {
          mod.GlobalWorkerOptions.workerSrc = './pdf/pdf.worker.min.mjs';
        }
        return { lib: mod, isBrowser: true };
      }
      // Node.js environment (automated offline audit verification)
      const mod = await import('pdfjs-dist/legacy/build/pdf.mjs');
      return { lib: mod, isBrowser: false };
    })();
  }
  return pdfjsLibPromise;
}

function isPdfSignaturePresent(uint8) {
  if (!uint8 || uint8.length < 5) return false;
  const searchLen = Math.min(uint8.length, 1024);
  let headerStr = '';
  for (let i = 0; i < searchLen; i++) {
    headerStr += String.fromCharCode(uint8[i]);
  }
  return headerStr.includes('%PDF-');
}

export function validatePdfFile(fileOrBytes) {
  if (!fileOrBytes) {
    return { valid: false, error: 'Please select a valid PDF file.' };
  }

  if (fileOrBytes instanceof Uint8Array || fileOrBytes instanceof ArrayBuffer) {
    const len = fileOrBytes.byteLength;
    if (len <= 0) return { valid: false, error: 'PDF buffer is empty (0 bytes).' };
    if (len > MAX_PDF_FILE_SIZE_BYTES) {
      return {
        valid: false,
        error: `PDF exceeds maximum allowed size of ${Math.round(MAX_PDF_FILE_SIZE_BYTES / (1024 * 1024))} MB.`
      };
    }
    return { valid: true, error: null, sizeBytes: len };
  }

  const size = Number(fileOrBytes.size || 0);
  if (size <= 0) {
    return { valid: false, error: 'Uploaded PDF file is empty (0 bytes).' };
  }
  if (size > MAX_PDF_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `PDF file exceeds maximum allowed size of ${Math.round(MAX_PDF_FILE_SIZE_BYTES / (1024 * 1024))} MB.`
    };
  }

  const mime = String(fileOrBytes.type || '').toLowerCase();
  const name = String(fileOrBytes.name || '').toLowerCase();
  if (mime !== 'application/pdf' && !name.endsWith('.pdf')) {
    return { valid: false, error: 'Invalid PDF file type.' };
  }

  return { valid: true, error: null, sizeBytes: size };
}

export function classifyPdfError(err) {
  const name = String(err?.name || '');
  const msg = String(err?.message || '');

  if (name === 'PasswordException' || /password|encrypted/i.test(msg)) {
    return 'This PDF is password-protected or encrypted. Please remove the password or upload unlocked page images.';
  }
  if (
    name === 'InvalidPDFException' ||
    name === 'MissingPDFException' ||
    name === 'FormatError' ||
    /invalid pdf|corrupt|startxref|stream must have data/i.test(msg)
  ) {
    return 'This PDF file appears corrupted or invalid and could not be opened.';
  }
  return msg || 'Failed to read PDF file.';
}

async function readPdfBytes(input) {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (typeof input?.arrayBuffer === 'function') {
    const buf = await input.arrayBuffer();
    return new Uint8Array(buf);
  }
  throw new Error('Unsupported PDF input source.');
}

/**
 * Reconstruct clean readable text lines from PDF.js textContent items using X/Y positioning.
 */
export function reconstructPdfTextLines(textContent) {
  const items = Array.isArray(textContent?.items) ? textContent.items : [];
  if (items.length === 0) return '';

  const rows = new Map();

  for (const item of items) {
    const str = String(item?.str || '');
    if (!str.trim() && !item?.hasEOL) continue;

    const transform = Array.isArray(item?.transform) ? item.transform : [1, 0, 0, 1, 0, 0];
    const x = Number(transform[4]) || 0;
    const y = Number(transform[5]) || 0;
    // Bucket baseline Y within ~3pt tolerance
    const yBucket = Math.round(y / 3) * 3;

    if (!rows.has(yBucket)) {
      rows.set(yBucket, []);
    }
    rows.get(yBucket).push({ x, str: str.trim(), hasEOL: Boolean(item?.hasEOL) });
  }

  // Sort rows top-to-bottom (higher PDF Y coordinate comes first)
  const sortedYs = Array.from(rows.keys()).sort((a, b) => b - a);
  const lines = [];

  for (const yKey of sortedYs) {
    const rowItems = rows.get(yKey).sort((a, b) => a.x - b.x);
    const joined = rowItems
      .map((r) => r.str)
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (joined) lines.push(joined);
  }

  return lines.join('\n');
}

function buildDocumentParams(bytes, isBrowser) {
  const params = {
    data: new Uint8Array(bytes),
    verbosity: 0
  };

  if (isBrowser) {
    params.cMapUrl = './pdf/cmaps/';
    params.cMapPacked = true;
    params.standardFontDataUrl = './pdf/standard_fonts/';
    params.wasmUrl = './pdf/wasm/';
    params.useWorkerFetch = true;
  }

  return params;
}

async function renderPageThumbnailUrl(page) {
  if (typeof document === 'undefined') return null;

  const baseViewport = page.getViewport({ scale: 1 });
  const targetScale = Math.min(0.45, 220 / Math.max(1, baseViewport.width));
  const viewport = page.getViewport({ scale: Math.max(0.15, targetScale) });

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));

  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    await page.render({ canvasContext: ctx, viewport }).promise;
    const blob = await new Promise((resolve) =>
      canvas.toBlob((b) => resolve(b || null), 'image/jpeg', 0.8)
    );
    return blob ? URL.createObjectURL(blob) : null;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function renderPageToPreprocessedPngBlob(page) {
  if (typeof document === 'undefined') return null;

  const baseViewport = page.getViewport({ scale: 1 });
  const target = calculateTargetDimensions(baseViewport.width * 2, baseViewport.height * 2, {
    maxDimension: 2200
  });
  const scale = target.width / Math.max(1, baseViewport.width);
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));

  try {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('Could not create Canvas 2D context to render scanned PDF page.');
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;

    // Gentle preprocessing preserving small serial numbers & watermarks
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    applyPixelTransforms(imageData.data, {
      grayscale: true,
      contrast: 1.15,
      brightness: 2,
      enableThreshold: false
    });
    ctx.putImageData(imageData, 0, 0);

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Failed to encode scanned PDF page image.'))),
        'image/png',
        0.94
      );
    });
    return blob;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

/**
 * Inspect PDF page count, per-page selectable-text vs scanned status, and preview thumbnails.
 */
export async function inspectPdfDocument(input, { maxPages = MAX_PDF_PAGES_LIMIT, generateThumbnails = true } = {}) {
  const check = validatePdfFile(input);
  if (!check.valid) {
    throw new Error(check.error);
  }

  const bytes = await readPdfBytes(input);
  if (!isPdfSignaturePresent(bytes)) {
    throw new Error('This PDF file appears corrupted or invalid (%PDF header missing).');
  }

  const { lib, isBrowser } = await loadPdfJs();
  const loadingTask = lib.getDocument(buildDocumentParams(bytes, isBrowser));

  let pdfDoc = null;
  const createdUrls = [];

  try {
    pdfDoc = await loadingTask.promise;
    const numPages = Number(pdfDoc.numPages || 0);

    if (numPages <= 0) {
      throw new Error('PDF contains zero readable pages.');
    }
    if (numPages > maxPages) {
      throw new Error(
        `PDF contains ${numPages} pages, which exceeds the ${maxPages}-page processing limit. Please split it before uploading.`
      );
    }

    const pages = [];
    for (let pageNo = 1; pageNo <= numPages; pageNo++) {
      const page = await pdfDoc.getPage(pageNo);
      try {
        const textContent = await page.getTextContent();
        const reconstructed = reconstructPdfTextLines(textContent);
        const charCount = reconstructed.replace(/\s+/g, '').length;
        const hasSelectableText = charCount >= MIN_DIGITAL_TEXT_CHARS;

        let previewUrl = null;
        if (generateThumbnails && isBrowser) {
          previewUrl = await renderPageThumbnailUrl(page);
          if (previewUrl) createdUrls.push(previewUrl);
        }

        pages.push({
          pageNumber: pageNo,
          hasSelectableText,
          charCount,
          selected: true,
          previewUrl
        });
      } finally {
        if (typeof page.cleanup === 'function') {
          page.cleanup();
        }
      }
    }

    const digitalCount = pages.filter((p) => p.hasSelectableText).length;
    const scannedCount = numPages - digitalCount;
    const modeSummary =
      digitalCount === numPages
        ? 'Digital PDF'
        : scannedCount === numPages
        ? 'Scanned PDF'
        : 'Mixed Digital + Scanned PDF';

    const cleanup = () => {
      for (const u of createdUrls) {
        try { URL.revokeObjectURL(u); } catch {}
      }
    };

    return {
      numPages,
      pages,
      digitalCount,
      scannedCount,
      isMixedPdf: digitalCount > 0 && scannedCount > 0,
      modeSummary,
      cleanup
    };
  } catch (err) {
    for (const u of createdUrls) {
      try { URL.revokeObjectURL(u); } catch {}
    }
    throw new Error(classifyPdfError(err));
  } finally {
    if (pdfDoc && typeof pdfDoc.destroy === 'function') {
      try { await pdfDoc.destroy(); } catch {}
    }
  }
}

/**
 * Process selected pages of a PDF sequentially:
 * - Digital pages: direct PDF.js text extraction (100% text fidelity, zero OCR delay)
 * - Scanned pages: Canvas render -> local Tesseract.js OCR
 * Aggregates parsed results across pages cleanly via category-specific parsers.
 */
export async function extractPdfDocument(input, options = {}) {
  const {
    categoryId = 'electricity_bill',
    selectedPages = null,
    languages = 'eng',
    onPageProgress = null,
    isCancelled = () => false,
    customScanOcrFn = null,
    ocrResourcePaths = {}
  } = options;

  const check = validatePdfFile(input);
  if (!check.valid) {
    throw new Error(check.error);
  }

  const bytes = await readPdfBytes(input);
  if (!isPdfSignaturePresent(bytes)) {
    throw new Error('This PDF file appears corrupted or invalid (%PDF header missing).');
  }

  const { lib, isBrowser } = await loadPdfJs();
  const loadingTask = lib.getDocument(buildDocumentParams(bytes, isBrowser));

  let pdfDoc = null;

  try {
    pdfDoc = await loadingTask.promise;
    const numPages = Number(pdfDoc.numPages || 0);
    if (numPages <= 0) {
      throw new Error('PDF contains zero readable pages.');
    }
    if (numPages > MAX_PDF_PAGES_LIMIT) {
      throw new Error(
        `PDF contains ${numPages} pages, which exceeds the ${MAX_PDF_PAGES_LIMIT}-page limit.`
      );
    }

    const pagesToProcess = Array.isArray(selectedPages) && selectedPages.length > 0
      ? Array.from(new Set(selectedPages.map(Number)))
          .filter((n) => Number.isInteger(n) && n >= 1 && n <= numPages)
          .sort((a, b) => a - b)
      : Array.from({ length: numPages }, (_, i) => i + 1);

    if (pagesToProcess.length === 0) {
      throw new Error('Please select at least one PDF page to extract.');
    }

    const perPageParsed = [];
    let digitalPagesCount = 0;
    let scannedPagesCount = 0;
    const pageSummaries = [];

    for (let idx = 0; idx < pagesToProcess.length; idx++) {
      if (isCancelled()) {
        throw new Error('PDF processing cancelled by user.');
      }

      const pageNo = pagesToProcess[idx];
      const page = await pdfDoc.getPage(pageNo);

      try {
        const textContent = await page.getTextContent();
        const reconstructedText = reconstructPdfTextLines(textContent);
        const charCount = reconstructedText.replace(/\s+/g, '').length;

        let rawText = '';
        let confidence = 100;
        let extractionMethod = 'pdf-text';

        if (charCount >= MIN_DIGITAL_TEXT_CHARS) {
          digitalPagesCount++;
          rawText = reconstructedText;
          confidence = 100;
          extractionMethod = 'pdf-text';

          if (typeof onPageProgress === 'function') {
            onPageProgress({
              pageNumber: pageNo,
              index: idx,
              total: pagesToProcess.length,
              extractionMethod,
              progressPercent: 100
            });
          }
        } else {
          scannedPagesCount++;
          extractionMethod = 'pdf-ocr';

          if (typeof onPageProgress === 'function') {
            onPageProgress({
              pageNumber: pageNo,
              index: idx,
              total: pagesToProcess.length,
              extractionMethod,
              progressPercent: 10
            });
          }

          if (typeof customScanOcrFn === 'function') {
            const customRes = await customScanOcrFn({ pageNo, page, languages });
            rawText = customRes?.rawText || '';
            confidence = Number(customRes?.confidence) || 0;
          } else if (isBrowser) {
            const pageBlob = await renderPageToPreprocessedPngBlob(page);
            if (!pageBlob) {
              throw new Error(`Failed to render PDF page ${pageNo} for OCR.`);
            }
            const ocrRes = await recognizeImage(pageBlob, {
              languages,
              resourcePaths: ocrResourcePaths,
              onProgress: (p) => {
                if (!isCancelled() && typeof onPageProgress === 'function') {
                  onPageProgress({
                    pageNumber: pageNo,
                    index: idx,
                    total: pagesToProcess.length,
                    extractionMethod,
                    progressPercent: Math.max(10, p.progressPercent || 10)
                  });
                }
              }
            });
            rawText = ocrRes.rawText;
            confidence = ocrRes.confidence;
          } else {
            extractionMethod = 'pdf-scan-requires-browser';
            rawText = '';
            confidence = 0;
          }
        }

        if (isCancelled()) {
          throw new Error('PDF processing cancelled by user.');
        }

        const parsedPage = parseDocumentByCategory(categoryId, rawText, confidence);
        parsedPage.pageNumber = pageNo;
        parsedPage.extractionMethod = extractionMethod;

        perPageParsed.push(parsedPage);
        pageSummaries.push({
          pageNumber: pageNo,
          extractionMethod,
          confidence,
          fieldCount: Object.keys(parsedPage.fields || {}).length
        });
      } finally {
        if (typeof page.cleanup === 'function') {
          page.cleanup();
        }
      }
    }

    const aggregated = aggregateCategoryExtractions(categoryId, perPageParsed);

    return {
      ...aggregated,
      isPdf: true,
      totalPdfPages: numPages,
      processedPages: pagesToProcess,
      digitalPagesCount,
      scannedPagesCount,
      pageSummaries
    };
  } catch (err) {
    if (String(err?.message || '').includes('cancelled')) {
      throw err;
    }
    throw new Error(classifyPdfError(err));
  } finally {
    if (pdfDoc && typeof pdfDoc.destroy === 'function') {
      try { await pdfDoc.destroy(); } catch {}
    }
  }
}
