/**
 * Local Browser OCR Service (Brick 2.1)
 * Uses lazy-loaded Tesseract.js with same-origin workers, WASM cores, and language models.
 * Independent of quotation state, UI components, Firestore, and localStorage.
 * No raw document text or sensitive PII is ever logged or transmitted externally.
 */

export const SUPPORTED_OCR_LANGUAGES = Object.freeze({
  eng: 'English',
  tel: 'Telugu',
  hin: 'Hindi'
});

const DEFAULT_BROWSER_OCR_PATHS = Object.freeze({
  workerPath: './ocr/worker.min.js',
  corePath: './ocr/core',
  langPath: './ocr/lang-data'
});

let tesseractModulePromise = null;
let activeWorker = null;
let activeLangKey = null;
let workerInitPromise = null;
let activeProgressHandler = null;
let sequentialQueue = Promise.resolve();

/**
 * Lazy-load tesseract.js so initial application startup stays fast.
 */
async function loadTesseractModule() {
  if (!tesseractModulePromise) {
    tesseractModulePromise = import('tesseract.js');
  }
  return tesseractModulePromise;
}

/**
 * Normalize and validate language selection (e.g. 'eng', 'eng+tel', ['eng', 'hin']).
 */
export function normalizeOcrLanguages(languages = 'eng') {
  const parts = Array.isArray(languages)
    ? languages
    : String(languages || 'eng')
        .split('+')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);

  const unique = [];
  for (const code of parts) {
    if (!SUPPORTED_OCR_LANGUAGES[code]) {
      throw new Error(`Unsupported OCR language code "${code}". Supported: ${Object.keys(SUPPORTED_OCR_LANGUAGES).join(', ')}.`);
    }
    if (!unique.includes(code)) {
      unique.push(code);
    }
  }

  return unique.length > 0 ? unique.join('+') : 'eng';
}

function getDefaultResourceOptions(customPaths = {}) {
  const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';

  if (isBrowser) {
    return {
      workerPath: customPaths.workerPath || DEFAULT_BROWSER_OCR_PATHS.workerPath,
      corePath: customPaths.corePath || DEFAULT_BROWSER_OCR_PATHS.corePath,
      langPath: customPaths.langPath || DEFAULT_BROWSER_OCR_PATHS.langPath,
      workerBlobURL: false,
      gzip: true,
      cacheMethod: 'write'
    };
  }

  // Node.js environment (used by automated offline verification scripts)
  const opts = { gzip: true };
  if (customPaths.langPath) {
    opts.langPath = customPaths.langPath;
  }
  if (customPaths.workerPath) opts.workerPath = customPaths.workerPath;
  if (customPaths.corePath) opts.corePath = customPaths.corePath;
  return opts;
}

/**
 * Initialize or reuse the local Tesseract OCR worker.
 */
export async function initOcrWorker({ languages = 'eng', onProgress = null, resourcePaths = {} } = {}) {
  const langKey = normalizeOcrLanguages(languages);

  if (onProgress) {
    activeProgressHandler = onProgress;
  }

  if (activeWorker && activeLangKey === langKey) {
    return { worker: activeWorker, langKey, reused: true, initMs: 0 };
  }

  if (workerInitPromise) {
    await workerInitPromise;
    if (activeWorker && activeLangKey === langKey) {
      return { worker: activeWorker, langKey, reused: true, initMs: 0 };
    }
  }

  const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const initTask = (async () => {
    await terminateOcrWorker();

    const mod = await loadTesseractModule();
    const createWorker = mod.createWorker || mod.default?.createWorker;
    const OEM = mod.OEM || mod.default?.OEM;

    if (typeof createWorker !== 'function') {
      throw new Error('Tesseract.js createWorker API unavailable.');
    }

    const resourceOptions = getDefaultResourceOptions(resourcePaths);

    if (onProgress) {
      activeProgressHandler = onProgress;
    }

    const oemMode = OEM?.LSTM_ONLY ?? 1;

    const worker = await createWorker(langKey, oemMode, {
      ...resourceOptions,
      logger: (message) => {
        if (typeof activeProgressHandler === 'function' && message) {
          const pct = Math.max(0, Math.min(100, Math.round((Number(message.progress) || 0) * 100)));
          activeProgressHandler({
            status: message.status || 'processing',
            progress: Number(message.progress) || 0,
            progressPercent: pct
          });
        }
      },
      errorHandler: () => {
        // Errors are surfaced via rejected worker promises cleanly without logging document data
      }
    });

    activeWorker = worker;
    activeLangKey = langKey;
    return worker;
  })();

  workerInitPromise = initTask;

  try {
    const worker = await initTask;
    const endTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      worker,
      langKey,
      reused: false,
      initMs: Math.round(endTime - startTime)
    };
  } finally {
    if (workerInitPromise === initTask) {
      workerInitPromise = null;
    }
  }
}

/**
 * Validate image input passed to recognizeImage.
 */
function assertValidImageInput(imageInput) {
  if (!imageInput) {
    throw new Error('No image input provided for OCR recognition.');
  }

  const isString = typeof imageInput === 'string';
  const isBlob = typeof Blob !== 'undefined' && imageInput instanceof Blob;
  const isCanvas = typeof HTMLCanvasElement !== 'undefined' && imageInput instanceof HTMLCanvasElement;
  const isImg = typeof HTMLImageElement !== 'undefined' && imageInput instanceof HTMLImageElement;
  const isBitmap = typeof ImageBitmap !== 'undefined' && imageInput instanceof ImageBitmap;
  const isBuffer = typeof Uint8Array !== 'undefined' && imageInput instanceof Uint8Array;

  if (!isString && !isBlob && !isCanvas && !isImg && !isBitmap && !isBuffer) {
    throw new Error('Unsupported OCR image input type.');
  }
}

/**
 * Run OCR on a single image cleanly inside the sequential queue.
 */
export function recognizeImage(imageInput, options = {}) {
  const {
    languages = 'eng',
    onProgress = null,
    resourcePaths = {},
    recognizeParams = null
  } = options;

  const job = async () => {
    assertValidImageInput(imageInput);

    const { worker, langKey, reused, initMs } = await initOcrWorker({
      languages,
      onProgress,
      resourcePaths
    });

    if (typeof onProgress === 'function') {
      activeProgressHandler = onProgress;
    }

    if (recognizeParams && typeof worker.setParameters === 'function') {
      await worker.setParameters(recognizeParams);
    }

    const startRecog = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const result = await worker.recognize(imageInput);
    const endRecog = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const rawText = result?.data?.text ?? '';
    const trimmedText = rawText.trim();
    const rawConfidence = Number(result?.data?.confidence);
    const confidence = Number.isFinite(rawConfidence)
      ? Math.max(0, Math.min(100, Number(rawConfidence.toFixed(1))))
      : 0;

    const words = trimmedText ? trimmedText.split(/\s+/).filter(Boolean) : [];
    const lines = trimmedText ? trimmedText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean) : [];

    return {
      text: trimmedText,
      rawText,
      confidence,
      languages: langKey,
      workerReused: reused,
      initMs,
      durationMs: Math.round(endRecog - startRecog),
      wordCount: words.length,
      lineCount: lines.length
    };
  };

  const queued = sequentialQueue.then(job, job);
  sequentialQueue = queued.catch(() => {});
  return queued;
}

/**
 * Process multiple images sequentially while reusing a single OCR worker.
 */
export async function recognizeSequential(images = [], options = {}) {
  if (!Array.isArray(images)) {
    throw new Error('recognizeSequential expects an array of image inputs.');
  }

  const {
    languages = 'eng',
    onItemProgress = null,
    resourcePaths = {}
  } = options;

  const results = [];
  const total = images.length;

  for (let i = 0; i < total; i++) {
    const item = images[i];
    try {
      const output = await recognizeImage(item, {
        languages,
        resourcePaths,
        onProgress: (prog) => {
          if (typeof onItemProgress === 'function') {
            onItemProgress({
              index: i,
              total,
              ...prog
            });
          }
        }
      });
      results.push({ index: i, success: true, ...output });
    } catch (error) {
      results.push({
        index: i,
        success: false,
        error: error?.message || 'OCR recognition failed.'
      });
    }
  }

  return results;
}

/**
 * Terminate the active OCR worker and free WebAssembly memory.
 */
export async function terminateOcrWorker() {
  activeProgressHandler = null;
  const workerToStop = activeWorker;
  activeWorker = null;
  activeLangKey = null;

  if (workerToStop && typeof workerToStop.terminate === 'function') {
    try {
      await workerToStop.terminate();
    } catch {
      // Ignore termination cleanup errors
    }
  }
}

export function getOcrWorkerStatus() {
  return {
    initialized: Boolean(activeWorker),
    activeLanguages: activeLangKey
  };
}
