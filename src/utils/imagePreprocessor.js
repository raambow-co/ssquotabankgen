/**
 * Local Browser Image Preprocessing Utilities (Brick 2.1)
 * Runs entirely in-browser via HTML5 Canvas APIs with no external network requests.
 * Preserves the original uploaded image and avoids destructive defaults that could
 * degrade small serial numbers or faint meter/nameplate typography.
 */

export const SUPPORTED_IMAGE_MIME_TYPES = Object.freeze([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp'
]);

export const SUPPORTED_IMAGE_EXTENSIONS = Object.freeze([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp'
]);

export const MAX_IMAGE_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_PDF_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB
export const MIN_IMAGE_DIMENSION = 32;
export const MAX_IMAGE_DIMENSION = 10000;

export const DEFAULT_PREPROCESS_OPTIONS = Object.freeze({
  maxDimension: 2200,
  grayscale: true,
  contrast: 1.18,        // Gentle enhancement preserving thin strokes
  brightness: 4,         // -100 to +100
  enableThreshold: false, // Off by default so faint serial digits are preserved
  thresholdLevel: 145,
  rotationDeg: 0,
  crop: null,            // Optional { x, y, width, height, unit?: 'px' | 'percent' }
  outputType: 'image/png',
  outputQuality: 0.92
});

/**
 * Validate image file format and size before attempting decode.
 */
export function validateImageFile(file) {
  if (!file || typeof file !== 'object') {
    return { valid: false, error: 'Please select a valid image file.' };
  }

  const size = Number(file.size || 0);
  if (size <= 0) {
    return { valid: false, error: 'Uploaded file is empty (0 bytes).' };
  }

  if (size > MAX_IMAGE_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `Image file exceeds maximum allowed size of ${Math.round(MAX_IMAGE_FILE_SIZE_BYTES / (1024 * 1024))} MB.`
    };
  }

  const rawType = String(file.type || '').toLowerCase().trim();
  const fileName = String(file.name || '').toLowerCase().trim();
  const hasValidMime = SUPPORTED_IMAGE_MIME_TYPES.includes(rawType);
  const hasValidExt = SUPPORTED_IMAGE_EXTENSIONS.some((ext) => fileName.endsWith(ext));

  if (!hasValidMime && !(rawType === '' && hasValidExt)) {
    return {
      valid: false,
      error: 'Unsupported image format. Supported formats: JPG, JPEG, PNG, and WEBP.'
    };
  }

  return {
    valid: true,
    error: null,
    mimeType: rawType || (hasValidExt ? 'image/' + fileName.split('.').pop().replace('jpg', 'jpeg') : 'image/png'),
    sizeBytes: size
  };
}

/**
 * Unified validator supporting both PDF (when allowed) and JPG/JPEG/PNG/WEBP image uploads.
 */
export function validateUploadFile(file, { allowPdf = true } = {}) {
  if (!file || typeof file !== 'object') {
    return { valid: false, error: 'Please select a valid file.' };
  }

  const rawType = String(file.type || '').toLowerCase().trim();
  const fileName = String(file.name || '').toLowerCase().trim();
  const isPdf = rawType === 'application/pdf' || fileName.endsWith('.pdf');

  if (isPdf) {
    if (!allowPdf) {
      return { valid: false, error: 'This upload slot accepts photograph images (JPG, PNG, WEBP) only.' };
    }
    const size = Number(file.size || 0);
    if (size <= 0) return { valid: false, error: 'Uploaded PDF file is empty (0 bytes).' };
    if (size > MAX_PDF_UPLOAD_BYTES) {
      return {
        valid: false,
        error: `PDF exceeds maximum allowed size of ${Math.round(MAX_PDF_UPLOAD_BYTES / (1024 * 1024))} MB.`
      };
    }
    return { valid: true, kind: 'pdf', mimeType: 'application/pdf', sizeBytes: size, error: null };
  }

  const imgCheck = validateImageFile(file);
  if (!imgCheck.valid) return imgCheck;
  return { ...imgCheck, kind: 'image' };
}

/**
 * Validate decoded pixel dimensions.
 */
export function validateImageDimensions(width, height) {
  const w = Number(width);
  const h = Number(height);

  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
    return { valid: false, error: 'Image dimensions could not be decoded.' };
  }

  if (w < MIN_IMAGE_DIMENSION || h < MIN_IMAGE_DIMENSION) {
    return {
      valid: false,
      error: `Image resolution (${w}x${h}) is too small for OCR. Minimum is ${MIN_IMAGE_DIMENSION}x${MIN_IMAGE_DIMENSION}px.`
    };
  }

  if (w > MAX_IMAGE_DIMENSION || h > MAX_IMAGE_DIMENSION) {
    return {
      valid: false,
      error: `Image resolution (${w}x${h}) exceeds safe limit (${MAX_IMAGE_DIMENSION}px).`
    };
  }

  return { valid: true, error: null, width: Math.round(w), height: Math.round(h) };
}

/**
 * Calculate aspect-preserving target dimensions.
 */
export function calculateTargetDimensions(width, height, { maxDimension = 2200 } = {}) {
  const w = Math.max(1, Math.round(Number(width) || 1));
  const h = Math.max(1, Math.round(Number(height) || 1));
  const limit = Math.max(MIN_IMAGE_DIMENSION, Number(maxDimension) || 2200);

  const longest = Math.max(w, h);
  if (longest <= limit) {
    return { width: w, height: h, scale: 1 };
  }

  const scale = limit / longest;
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
    scale
  };
}

/**
 * Clamp and convert optional crop box to safe pixel bounds.
 */
export function computeNormalizedCrop(sourceWidth, sourceHeight, crop) {
  const sw = Math.max(1, Math.round(sourceWidth));
  const sh = Math.max(1, Math.round(sourceHeight));

  if (!crop || typeof crop !== 'object') {
    return { x: 0, y: 0, width: sw, height: sh };
  }

  const isPercent = crop.unit === 'percent';
  const rawX = Number(crop.x) || 0;
  const rawY = Number(crop.y) || 0;
  const rawW = Number(crop.width) || (isPercent ? 100 : sw);
  const rawH = Number(crop.height) || (isPercent ? 100 : sh);

  const x = Math.max(0, Math.min(sw - 1, Math.round(isPercent ? (rawX / 100) * sw : rawX)));
  const y = Math.max(0, Math.min(sh - 1, Math.round(isPercent ? (rawY / 100) * sh : rawY)));
  const width = Math.max(1, Math.min(sw - x, Math.round(isPercent ? (rawW / 100) * sw : rawW)));
  const height = Math.max(1, Math.min(sh - y, Math.round(isPercent ? (rawH / 100) * sh : rawH)));

  return { x, y, width, height };
}

/**
 * Pure pixel-buffer transforms (brightness -> contrast -> optional grayscale -> optional threshold).
 * Works directly on Uint8ClampedArray / ImageData for deterministic behavior and testing.
 */
export function applyPixelTransforms(rgbaData, options = {}) {
  const {
    grayscale = DEFAULT_PREPROCESS_OPTIONS.grayscale,
    contrast = DEFAULT_PREPROCESS_OPTIONS.contrast,
    brightness = DEFAULT_PREPROCESS_OPTIONS.brightness,
    enableThreshold = DEFAULT_PREPROCESS_OPTIONS.enableThreshold,
    thresholdLevel = DEFAULT_PREPROCESS_OPTIONS.thresholdLevel
  } = options;

  const data = rgbaData;
  const contrastFactor = Math.max(0.2, Math.min(3.0, Number(contrast) || 1));
  const brightOffset = Math.max(-100, Math.min(100, Number(brightness) || 0)) * 2.55;
  const threshold = Math.max(0, Math.min(255, Number(thresholdLevel) || 145));

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    if (brightOffset !== 0) {
      r += brightOffset;
      g += brightOffset;
      b += brightOffset;
    }

    if (contrastFactor !== 1) {
      r = (r - 128) * contrastFactor + 128;
      g = (g - 128) * contrastFactor + 128;
      b = (b - 128) * contrastFactor + 128;
    }

    r = r < 0 ? 0 : r > 255 ? 255 : r;
    g = g < 0 ? 0 : g > 255 ? 255 : g;
    b = b < 0 ? 0 : b > 255 ? 255 : b;

    if (grayscale || enableThreshold) {
      let lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      if (enableThreshold) {
        lum = lum >= threshold ? 255 : 0;
      }
      data[i] = lum;
      data[i + 1] = lum;
      data[i + 2] = lum;
    } else {
      data[i] = Math.round(r);
      data[i + 1] = Math.round(g);
      data[i + 2] = Math.round(b);
    }
  }

  return data;
}

/**
 * Decode an uploaded File/Blob into a drawable bitmap/image with orientation correction where supported.
 */
export async function loadAndValidateImage(file) {
  const fileCheck = validateImageFile(file);
  if (!fileCheck.valid) {
    throw new Error(fileCheck.error);
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('Browser Canvas environment is required to decode image files.');
  }

  const originalUrl = URL.createObjectURL(file);

  try {
    // Prefer createImageBitmap with EXIF orientation correction where supported
    if (typeof createImageBitmap === 'function') {
      try {
        const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
        const dimCheck = validateImageDimensions(bitmap.width, bitmap.height);
        if (!dimCheck.valid) {
          bitmap.close();
          throw new Error(dimCheck.error);
        }
        return {
          drawable: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          originalUrl,
          orientationCorrected: true,
          releaseDrawable: () => bitmap.close()
        };
      } catch (err) {
        if (err?.message?.includes('too small') || err?.message?.includes('exceeds safe limit')) {
          throw err;
        }
        // Fallback to HTMLImageElement if browser rejects options
      }
    }

    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode image file. The file may be corrupted.'));
      el.src = originalUrl;
    });

    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const dimCheck = validateImageDimensions(w, h);
    if (!dimCheck.valid) {
      throw new Error(dimCheck.error);
    }

    return {
      drawable: img,
      width: w,
      height: h,
      originalUrl,
      orientationCorrected: true,
      releaseDrawable: () => {}
    };
  } catch (err) {
    URL.revokeObjectURL(originalUrl);
    throw err;
  }
}

/**
 * Preprocess an uploaded image file via Canvas APIs while preserving originalUrl.
 */
export async function preprocessImage(file, userOptions = {}) {
  const options = { ...DEFAULT_PREPROCESS_OPTIONS, ...userOptions };
  const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const decoded = await loadAndValidateImage(file);
  let canvas = null;

  try {
    const cropBox = computeNormalizedCrop(decoded.width, decoded.height, options.crop);
    const angleDeg = ((Number(options.rotationDeg) || 0) % 360 + 360) % 360;
    const angleRad = (angleDeg * Math.PI) / 180;

    // Bounding dimensions after rotation
    const rotatedW = Math.max(
      1,
      Math.round(Math.abs(cropBox.width * Math.cos(angleRad)) + Math.abs(cropBox.height * Math.sin(angleRad)))
    );
    const rotatedH = Math.max(
      1,
      Math.round(Math.abs(cropBox.width * Math.sin(angleRad)) + Math.abs(cropBox.height * Math.cos(angleRad)))
    );

    const target = calculateTargetDimensions(rotatedW, rotatedH, {
      maxDimension: options.maxDimension
    });

    canvas = document.createElement('canvas');
    canvas.width = target.width;
    canvas.height = target.height;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('Could not acquire 2D Canvas context for preprocessing.');
    }

    // Fill white background before rotation so rotated edges remain neutral
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, target.width, target.height);

    ctx.save();
    ctx.translate(target.width / 2, target.height / 2);
    ctx.rotate(angleRad);
    ctx.scale(target.scale, target.scale);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    ctx.drawImage(
      decoded.drawable,
      cropBox.x,
      cropBox.y,
      cropBox.width,
      cropBox.height,
      -cropBox.width / 2,
      -cropBox.height / 2,
      cropBox.width,
      cropBox.height
    );
    ctx.restore();

    // Apply pixel transforms (brightness, contrast, optional grayscale/threshold)
    const imageData = ctx.getImageData(0, 0, target.width, target.height);
    applyPixelTransforms(imageData.data, options);
    ctx.putImageData(imageData, 0, 0);

    const preprocessedBlob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Failed to encode preprocessed canvas image.'));
        },
        options.outputType || 'image/png',
        options.outputQuality ?? 0.92
      );
    });

    const preprocessedUrl = URL.createObjectURL(preprocessedBlob);
    const endTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

    // Release intermediate decoded bitmap and temporary canvas backing pixels right away
    decoded.releaseDrawable();
    canvas.width = 0;
    canvas.height = 0;
    canvas = null;

    const result = {
      originalFile: file,
      originalUrl: decoded.originalUrl,
      preprocessedBlob,
      preprocessedUrl,
      originalWidth: decoded.width,
      originalHeight: decoded.height,
      width: target.width,
      height: target.height,
      scale: target.scale,
      orientationCorrected: decoded.orientationCorrected,
      appliedOptions: options,
      durationMs: Math.round(endTime - startTime)
    };

    return {
      ...result,
      cleanup: () => cleanupPreprocessResult(result)
    };
  } catch (err) {
    decoded.releaseDrawable();
    URL.revokeObjectURL(decoded.originalUrl);
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
    throw err;
  }
}

/**
 * Release temporary Blob/Object URLs cleanly when clearing or closing the OCR UI.
 */
export function cleanupPreprocessResult(result) {
  if (!result) return;
  if (result.originalUrl && typeof URL !== 'undefined') {
    try { URL.revokeObjectURL(result.originalUrl); } catch {}
  }
  if (result.preprocessedUrl && typeof URL !== 'undefined') {
    try { URL.revokeObjectURL(result.preprocessedUrl); } catch {}
  }
}
