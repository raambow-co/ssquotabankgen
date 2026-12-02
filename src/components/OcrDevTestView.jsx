import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Upload,
  Play,
  RotateCw,
  Trash2,
  ShieldCheck,
  Loader2,
  SlidersHorizontal,
  FileImage,
  AlertCircle
} from 'lucide-react';
import {
  preprocessImage,
  cleanupPreprocessResult,
  DEFAULT_PREPROCESS_OPTIONS,
  validateImageFile
} from '../utils/imagePreprocessor';
import {
  recognizeImage,
  terminateOcrWorker,
  SUPPORTED_OCR_LANGUAGES
} from '../services/ocrService';

export default function OcrDevTestView({ onBack }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [preprocessOpts, setPreprocessOpts] = useState({
    ...DEFAULT_PREPROCESS_OPTIONS,
    cropEnabled: false,
    cropX: 0,
    cropY: 0,
    cropW: 100,
    cropH: 100
  });
  const [previewData, setPreviewData] = useState(null);
  const [language, setLanguage] = useState('eng');

  const [isPreprocessing, setIsPreprocessing] = useState(false);
  const [isRecognizing, setIsRecognizing] = useState(false);
  const [progress, setProgress] = useState({ status: '', progressPercent: 0 });
  const [activeTarget, setActiveTarget] = useState('preprocessed');
  const [ocrResult, setOcrResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const previewRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    previewRef.current = previewData;
  }, [previewData]);

  // Clean up object URLs and OCR worker when unmounting dev test view
  useEffect(() => {
    return () => {
      if (previewRef.current) {
        cleanupPreprocessResult(previewRef.current);
      }
      terminateOcrWorker();
    };
  }, []);

  const buildPreprocessOptions = (opts) => ({
    maxDimension: Number(opts.maxDimension) || 2200,
    grayscale: Boolean(opts.grayscale),
    contrast: Number(opts.contrast) || 1.18,
    brightness: Number(opts.brightness) || 0,
    enableThreshold: Boolean(opts.enableThreshold),
    thresholdLevel: Number(opts.thresholdLevel) || 145,
    rotationDeg: Number(opts.rotationDeg) || 0,
    crop: opts.cropEnabled
      ? {
          x: Number(opts.cropX) || 0,
          y: Number(opts.cropY) || 0,
          width: Number(opts.cropW) || 100,
          height: Number(opts.cropH) || 100,
          unit: 'percent'
        }
      : null
  });

  const runPreprocess = async (file, opts) => {
    if (!file) return;
    setErrorMsg('');
    setIsPreprocessing(true);
    try {
      const next = await preprocessImage(file, buildPreprocessOptions(opts));
      if (previewRef.current) {
        cleanupPreprocessResult(previewRef.current);
      }
      previewRef.current = next;
      setPreviewData(next);
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to preprocess image.');
    } finally {
      setIsPreprocessing(false);
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const check = validateImageFile(file);
    if (!check.valid) {
      setErrorMsg(check.error);
      return;
    }

    setOcrResult(null);
    setSelectedFile(file);
    await runPreprocess(file, preprocessOpts);
  };

  const updateOption = (key, value) => {
    setPreprocessOpts((prev) => ({ ...prev, [key]: value }));
  };

  const handleApplyPreprocessing = async () => {
    if (!selectedFile) return;
    await runPreprocess(selectedFile, preprocessOpts);
  };

  const handleRunOcr = async (target = activeTarget) => {
    if (!selectedFile || !previewData) {
      setErrorMsg('Please upload a JPG, PNG, or WEBP image first.');
      return;
    }

    setActiveTarget(target);
    setErrorMsg('');
    setOcrResult(null);
    setIsRecognizing(true);
    setProgress({ status: 'initializing worker', progressPercent: 5 });

    const inputSource =
      target === 'original' ? previewData.originalUrl : previewData.preprocessedUrl;

    try {
      const res = await recognizeImage(inputSource, {
        languages: language,
        onProgress: (p) => {
          setProgress({
            status: p.status || 'processing',
            progressPercent: p.progressPercent ?? 0
          });
        }
      });

      setOcrResult({
        ...res,
        testedImageType: target
      });
      setProgress({ status: 'completed', progressPercent: 100 });
    } catch (err) {
      setErrorMsg(err?.message || 'Local OCR processing failed.');
      setProgress({ status: 'failed', progressPercent: 0 });
    } finally {
      setIsRecognizing(false);
    }
  };

  const handleClear = async () => {
    if (previewRef.current) {
      cleanupPreprocessResult(previewRef.current);
      previewRef.current = null;
    }
    setPreviewData(null);
    setSelectedFile(null);
    setOcrResult(null);
    setErrorMsg('');
    setProgress({ status: '', progressPercent: 0 });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    await terminateOcrWorker();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-amber-200 rounded-xl p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>Back</span>
            </button>
            <span className="px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider rounded bg-amber-100 text-amber-800 border border-amber-300">
              Dev Only • Brick 2.1
            </span>
          </div>
          <h1 className="text-lg font-extrabold text-slate-900">
            Local Tesseract.js OCR &amp; Image Preprocessing Lab
          </h1>
          <p className="text-xs text-slate-600 flex items-center gap-1.5">
            <ShieldCheck size={14} className="text-emerald-600 shrink-0" />
            <span>
              100% browser-local WASM OCR. No files or extracted text are saved to localStorage, uploaded to Firestore, or sent externally.
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleClear}
            disabled={isRecognizing || isPreprocessing}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            <Trash2 size={14} />
            <span>Clear &amp; Release Memory</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 text-xs text-red-800 flex items-center gap-2">
          <AlertCircle size={15} className="shrink-0 text-red-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Upload & Controls Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: Upload & OCR Run Controls */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4 shadow-xs">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Upload size={16} className="text-slate-600" />
            <span>1. Document Image Upload</span>
          </h2>

          <label className="block border-2 border-dashed border-slate-300 hover:border-slate-500 rounded-xl p-4 text-center cursor-pointer bg-slate-50 transition">
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
            <FileImage size={24} className="mx-auto text-slate-400 mb-1.5" />
            <div className="text-xs font-semibold text-slate-700">
              {selectedFile ? selectedFile.name : 'Choose JPG, PNG, or WEBP image'}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {selectedFile
                ? `${(selectedFile.size / 1024).toFixed(1)} KB`
                : 'Synthetic or redacted documents recommended (max 15 MB)'}
            </div>
          </label>

          {/* Language Selection */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Recognition Language Model
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              disabled={isRecognizing}
              className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-800"
            >
              <option value="eng">English ({SUPPORTED_OCR_LANGUAGES.eng}) — Default</option>
              <option value="eng+tel">English + Telugu (eng+tel)</option>
              <option value="eng+hin">English + Hindi (eng+hin)</option>
            </select>
          </div>

          {/* OCR Mode & Start Controls */}
          <div className="space-y-2 pt-1">
            <div className="text-xs font-semibold text-slate-700">Run Recognition</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleRunOcr('preprocessed')}
                disabled={!previewData || isRecognizing || isPreprocessing}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-bold bg-[#0f172a] hover:bg-slate-800 text-white disabled:opacity-40 cursor-pointer"
              >
                {isRecognizing && activeTarget === 'preprocessed' ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Play size={14} />
                )}
                <span>Start OCR (Preprocessed)</span>
              </button>

              <button
                type="button"
                onClick={() => handleRunOcr('original')}
                disabled={!previewData || isRecognizing || isPreprocessing}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-300 disabled:opacity-40 cursor-pointer"
              >
                {isRecognizing && activeTarget === 'original' ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Play size={14} />
                )}
                <span>Test Original</span>
              </button>
            </div>
          </div>

          {/* Progress Indicator */}
          {(isRecognizing || progress.progressPercent > 0) && (
            <div className="space-y-1.5 pt-1">
              <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                <span className="capitalize truncate">{progress.status || 'processing'}</span>
                <span>{progress.progressPercent}%</span>
              </div>
              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all duration-200"
                  style={{ width: `${progress.progressPercent}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Middle: Preprocessing Controls */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <SlidersHorizontal size={16} className="text-slate-600" />
              <span>2. Canvas Preprocessing</span>
            </h2>
            <button
              type="button"
              onClick={handleApplyPreprocessing}
              disabled={!selectedFile || isPreprocessing || isRecognizing}
              className="px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white disabled:opacity-40 cursor-pointer"
            >
              {isPreprocessing ? 'Applying...' : 'Re-process'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Rotation</label>
              <button
                type="button"
                onClick={() => updateOption('rotationDeg', (preprocessOpts.rotationDeg + 90) % 360)}
                className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 border border-slate-300 rounded-lg bg-slate-50 hover:bg-slate-100 font-semibold cursor-pointer"
              >
                <RotateCw size={13} />
                <span>{preprocessOpts.rotationDeg}°</span>
              </button>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Max Dimension</label>
              <select
                value={preprocessOpts.maxDimension}
                onChange={(e) => updateOption('maxDimension', Number(e.target.value))}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-medium"
              >
                <option value={1200}>1200 px</option>
                <option value={1800}>1800 px</option>
                <option value={2200}>2200 px (Default)</option>
                <option value={3000}>3000 px</option>
              </select>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-slate-700">Contrast: {preprocessOpts.contrast}</label>
              <input
                type="range"
                min="0.8"
                max="2.0"
                step="0.05"
                value={preprocessOpts.contrast}
                onChange={(e) => updateOption('contrast', Number(e.target.value))}
                className="w-36"
              />
            </div>

            <div className="flex items-center justify-between">
              <label className="font-semibold text-slate-700">Brightness: {preprocessOpts.brightness}</label>
              <input
                type="range"
                min="-50"
                max="50"
                step="2"
                value={preprocessOpts.brightness}
                onChange={(e) => updateOption('brightness', Number(e.target.value))}
                className="w-36"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={preprocessOpts.grayscale}
                  onChange={(e) => updateOption('grayscale', e.target.checked)}
                />
                <span>Grayscale Conversion</span>
              </label>

              <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={preprocessOpts.enableThreshold}
                  onChange={(e) => updateOption('enableThreshold', e.target.checked)}
                />
                <span>Thresholding</span>
              </label>
            </div>

            {preprocessOpts.enableThreshold && (
              <div className="flex items-center justify-between">
                <label className="font-semibold text-slate-700">Threshold Level: {preprocessOpts.thresholdLevel}</label>
                <input
                  type="range"
                  min="80"
                  max="220"
                  step="5"
                  value={preprocessOpts.thresholdLevel}
                  onChange={(e) => updateOption('thresholdLevel', Number(e.target.value))}
                  className="w-36"
                />
              </div>
            )}

            <div className="pt-1 border-t border-slate-100">
              <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={preprocessOpts.cropEnabled}
                  onChange={(e) => updateOption('cropEnabled', e.target.checked)}
                />
                <span>Enable Percentage Crop</span>
              </label>
              {preprocessOpts.cropEnabled && (
                <div className="grid grid-cols-4 gap-2 mt-2">
                  <div>
                    <span className="block text-[10px] text-slate-500">X %</span>
                    <input
                      type="number"
                      min="0"
                      max="95"
                      value={preprocessOpts.cropX}
                      onChange={(e) => updateOption('cropX', Number(e.target.value))}
                      className="w-full px-2 py-1 border border-slate-300 rounded"
                    />
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-500">Y %</span>
                    <input
                      type="number"
                      min="0"
                      max="95"
                      value={preprocessOpts.cropY}
                      onChange={(e) => updateOption('cropY', Number(e.target.value))}
                      className="w-full px-2 py-1 border border-slate-300 rounded"
                    />
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-500">W %</span>
                    <input
                      type="number"
                      min="5"
                      max="100"
                      value={preprocessOpts.cropW}
                      onChange={(e) => updateOption('cropW', Number(e.target.value))}
                      className="w-full px-2 py-1 border border-slate-300 rounded"
                    />
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-500">H %</span>
                    <input
                      type="number"
                      min="5"
                      max="100"
                      value={preprocessOpts.cropH}
                      onChange={(e) => updateOption('cropH', Number(e.target.value))}
                      className="w-full px-2 py-1 border border-slate-300 rounded"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Metrics & Raw Text Result */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-xs flex flex-col">
          <h2 className="text-sm font-bold text-slate-900">3. Extracted Raw Text &amp; Metrics</h2>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-2">
              <div className="text-[10px] uppercase font-bold text-slate-500">Confidence</div>
              <div className="text-sm font-extrabold text-slate-900">
                {ocrResult ? `${ocrResult.confidence}%` : '--'}
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-2">
              <div className="text-[10px] uppercase font-bold text-slate-500">Duration</div>
              <div className="text-sm font-extrabold text-slate-900">
                {ocrResult ? `${(ocrResult.durationMs / 1000).toFixed(2)}s` : '--'}
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-2">
              <div className="text-[10px] uppercase font-bold text-slate-500">Source</div>
              <div className="text-xs font-bold text-slate-900 capitalize mt-0.5">
                {ocrResult ? ocrResult.testedImageType : '--'}
              </div>
            </div>
          </div>

          <textarea
            readOnly
            value={ocrResult ? ocrResult.rawText : ''}
            placeholder="Run OCR to inspect raw extracted text..."
            className="flex-1 min-h-[210px] w-full p-3 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg resize-y focus:outline-none"
          />

          {ocrResult && (
            <div className="text-[11px] text-slate-500 flex justify-between">
              <span>Language: {ocrResult.languages}</span>
              <span>
                Init: {ocrResult.initMs} ms ({ocrResult.workerReused ? 'Reused worker' : 'Cold init'})
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Side-by-Side Image Preview */}
      {previewData && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-800">
              <span>Original Image Preview</span>
              <span className="font-mono text-[11px] text-slate-500">
                {previewData.originalWidth} × {previewData.originalHeight} px
              </span>
            </div>
            <div className="bg-slate-100 rounded-lg p-2 flex items-center justify-center min-h-[260px] max-h-[420px] overflow-auto">
              <img
                src={previewData.originalUrl}
                alt="Original document preview"
                className="max-w-full max-h-[390px] object-contain rounded"
              />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-800">
              <span>Preprocessed Canvas Preview</span>
              <span className="font-mono text-[11px] text-slate-500">
                {previewData.width} × {previewData.height} px ({previewData.durationMs} ms)
              </span>
            </div>
            <div className="bg-slate-100 rounded-lg p-2 flex items-center justify-center min-h-[260px] max-h-[420px] overflow-auto">
              <img
                src={previewData.preprocessedUrl}
                alt="Preprocessed document preview"
                className="max-w-full max-h-[390px] object-contain rounded"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
