import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Upload,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Trash2,
  RefreshCw,
  ShieldCheck,
  FileImage,
  FileText,
  Ban,
  Info,
  Zap,
  CreditCard,
  UserCheck,
  FileCheck2,
  ClipboardCheck,
  Sun,
  Cpu,
  Gauge,
  Camera,
  MapPin
} from 'lucide-react';
import {
  parseDocumentByCategory,
  aggregateCategoryExtractions,
  extractExifGeoMetadata
} from '../services/ocrParsers';
import { recognizeImage, terminateOcrWorker, SUPPORTED_OCR_LANGUAGES } from '../services/ocrService';
import { inspectPdfDocument, extractPdfDocument } from '../services/pdfService';
import { preprocessImage, cleanupPreprocessResult, validateUploadFile } from '../utils/imagePreprocessor';
import { directApplyAutofillToQuotation } from '../utils/autofillEngine';
import { UPLOAD_SECTIONS, ALL_UPLOAD_SLOTS } from '../utils/uploadSlots';
import { getGeminiConfig, extractDocumentsWithGemini } from '../services/geminiExtractService';

const SLOT_ICONS = {
  electricity_bill: Zap,
  aadhaar_front: UserCheck,
  aadhaar_back: UserCheck,
  pan: CreditCard,
  feasibility: FileCheck2,
  feasibility_report: ClipboardCheck,
  dcr_numbers: Sun,
  inverter_number: Cpu,
  net_meter: Gauge,
  installation_photo: Camera,
  geo_tagged_photo: MapPin
};

function createQueueItem(file, kind = 'image') {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    file,
    kind,
    name: file.name,
    size: file.size,
    previewUrl: kind === 'image' ? URL.createObjectURL(file) : null,
    pdfMeta: null,
    pageStatusText: '',
    status: kind === 'pdf' ? 'inspecting' : 'idle',
    progressPercent: 0,
    error: '',
    parsedResult: null
  };
}

export const SmartAutoFillModal = ({
  isOpen,
  onClose,
  currentQuotation,
  onExtractionComplete,
  onUpdateSessionPhotos
}) => {
  const [language, setLanguage] = useState('eng');
  const [uploadsBySlot, setUploadsBySlot] = useState({});
  const [dragOverSlot, setDragOverSlot] = useState(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [overallProgress, setOverallProgress] = useState({ current: 0, total: 0, activeLabel: '' });
  const [modalError, setModalError] = useState('');

  const abortRef = useRef(false);
  const uploadsRef = useRef(uploadsBySlot);
  uploadsRef.current = uploadsBySlot;

  const isFileProtocol =
    typeof window !== 'undefined' && window.location?.protocol === 'file:';

  const revokeItemResources = (item) => {
    if (!item) return;
    if (item.previewUrl) {
      try { URL.revokeObjectURL(item.previewUrl); } catch {}
    }
    if (item.pdfMeta?.cleanup) {
      try { item.pdfMeta.cleanup(); } catch {}
    }
  };

  const revokeSlotItems = (items = []) => {
    for (const item of items) {
      revokeItemResources(item);
    }
  };

  const cleanupAllTransientOcrState = async () => {
    abortRef.current = true;
    const current = uploadsRef.current || {};
    Object.values(current).forEach((arr) => revokeSlotItems(arr));
    setUploadsBySlot({});
    setOverallProgress({ current: 0, total: 0, activeLabel: '' });
    setModalError('');
    setIsProcessing(false);
    await terminateOcrWorker();
  };

  useEffect(() => {
    if (!isOpen) {
      cleanupAllTransientOcrState();
      return () => {
        const current = uploadsRef.current || {};
        Object.values(current).forEach((arr) => revokeSlotItems(arr));
        terminateOcrWorker();
      };
    }

    const prevOverflow = typeof document !== 'undefined' ? document.body.style.overflow : '';
    if (typeof document !== 'undefined') {
      document.body.style.overflow = 'hidden';
    }

    return () => {
      if (typeof document !== 'undefined') {
        document.body.style.overflow = prevOverflow;
      }
      const current = uploadsRef.current || {};
      Object.values(current).forEach((arr) => revokeSlotItems(arr));
      terminateOcrWorker();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const updateItemState = (slotId, itemId, patchOrFn) => {
    setUploadsBySlot((prev) => ({
      ...prev,
      [slotId]: (prev[slotId] || []).map((item) => {
        if (item.id !== itemId) return item;
        const patch = typeof patchOrFn === 'function' ? patchOrFn(item) : patchOrFn;
        return { ...item, ...patch };
      })
    }));
  };

  const inspectQueuedPdf = async (slotId, item) => {
    try {
      const meta = await inspectPdfDocument(item.file, { generateThumbnails: true });
      updateItemState(slotId, item.id, {
        status: 'idle',
        pdfMeta: meta,
        pageStatusText: `${meta.modeSummary} (${meta.numPages} page${meta.numPages > 1 ? 's' : ''})`
      });
    } catch (err) {
      updateItemState(slotId, item.id, {
        status: 'failed',
        error: err?.message || 'Failed to inspect PDF file.'
      });
    }
  };

  const handleAddFiles = async (slotMeta, fileList, { replaceItemId = null } = {}) => {
    if (!fileList || fileList.length === 0) return;
    setModalError('');

    const incoming = Array.from(fileList);
    const validItems = [];
    for (const file of incoming) {
      const check = validateUploadFile(file, { allowPdf: slotMeta.requiresOcr });
      if (!check.valid) {
        setModalError(`${file.name}: ${check.error}`);
        continue;
      }
      if (check.kind === 'pdf' && isFileProtocol) {
        setModalError(
          `${file.name}: PDF.js Web Worker is unavailable in standalone file:// mode. Run via Vite, Vercel, or Firebase Hosting.`
        );
        continue;
      }
      const item = createQueueItem(file, check.kind);
      if (!slotMeta.requiresOcr) {
        item.status = 'preview-only';
        item.progressPercent = 100;
      }
      validItems.push(item);
    }

    if (validItems.length === 0) return;

    setUploadsBySlot((prev) => {
      const existing = prev[slotMeta.slotId] || [];
      if (replaceItemId) {
        const replacedList = existing.map((it) => {
          if (it.id !== replaceItemId) return it;
          revokeItemResources(it);
          return validItems[0];
        });
        return {
          ...prev,
          [slotMeta.slotId]: replacedList
        };
      }
      if (!slotMeta.multiple) {
        revokeSlotItems(existing);
        return {
          ...prev,
          [slotMeta.slotId]: [validItems[0]]
        };
      }
      return {
        ...prev,
        [slotMeta.slotId]: [...existing, ...validItems]
      };
    });

    const queuedToInspect = slotMeta.multiple && !replaceItemId ? validItems : [validItems[0]];
    for (const item of queuedToInspect) {
      if (item.kind === 'pdf') {
        inspectQueuedPdf(slotMeta.slotId, item);
      }
    }
  };

  const handleTogglePdfPage = (slotId, itemId, pageNumber) => {
    updateItemState(slotId, itemId, (item) => {
      if (!item.pdfMeta) return {};
      const nextPages = item.pdfMeta.pages.map((p) =>
        p.pageNumber === pageNumber ? { ...p, selected: !p.selected } : p
      );
      return {
        pdfMeta: { ...item.pdfMeta, pages: nextPages }
      };
    });
  };

  const handleSelectAllPdfPages = (slotId, itemId, selectedFlag) => {
    updateItemState(slotId, itemId, (item) => {
      if (!item.pdfMeta) return {};
      const nextPages = item.pdfMeta.pages.map((p) => ({ ...p, selected: selectedFlag }));
      return {
        pdfMeta: { ...item.pdfMeta, pages: nextPages }
      };
    });
  };

  const handleRemoveItem = (slotId, itemId) => {
    setUploadsBySlot((prev) => {
      const list = prev[slotId] || [];
      const target = list.find((it) => it.id === itemId);
      if (target) revokeItemResources(target);
      return { ...prev, [slotId]: list.filter((it) => it.id !== itemId) };
    });
  };

  const handleClearAll = async () => {
    await cleanupAllTransientOcrState();
  };

  const processSingleItem = async (slotMeta, item) => {
    const parserCatId = slotMeta.parserCategoryId;

    if (!slotMeta.requiresOcr) {
      updateItemState(slotMeta.slotId, item.id, { status: 'preview-only', progressPercent: 100 });
      return { ok: true, parsed: parseDocumentByCategory(parserCatId, '', null) };
    }

    if (item.kind === 'pdf') {
      const selectedPages = (item.pdfMeta?.pages || [])
        .filter((p) => p.selected)
        .map((p) => p.pageNumber);

      if (item.pdfMeta && selectedPages.length === 0) {
        const msg = 'No PDF pages selected.';
        updateItemState(slotMeta.slotId, item.id, { status: 'failed', error: msg });
        return { ok: false, name: item.name, category: slotMeta.label, error: msg };
      }

      updateItemState(slotMeta.slotId, item.id, {
        status: 'extracting',
        progressPercent: 5,
        error: '',
        pageStatusText: 'Starting PDF extraction...'
      });

      const activeLanguages = language || 'eng';

      try {
        const extracted = await extractPdfDocument(item.file, {
          categoryId: parserCatId,
          selectedPages: selectedPages.length > 0 ? selectedPages : null,
          languages: activeLanguages,
          isCancelled: () => abortRef.current,
          onPageProgress: (prog) => {
            if (abortRef.current) return;
            const pct = Math.min(
              99,
              Math.round(((prog.index + (prog.progressPercent || 0) / 100) / Math.max(1, prog.total)) * 100)
            );
            const modeStr = prog.extractionMethod === 'pdf-text' ? 'Digital Text' : `Scanned OCR ${prog.progressPercent}%`;
            updateItemState(slotMeta.slotId, item.id, {
              progressPercent: pct,
              pageStatusText: `Page ${prog.pageNumber}/${prog.total} (${modeStr})`
            });
          }
        });

        if (abortRef.current) {
          updateItemState(slotMeta.slotId, item.id, { status: 'cancelled', progressPercent: 0 });
          return { ok: false, cancelled: true };
        }

        const modeNote = `${extracted.digitalPagesCount} text, ${extracted.scannedPagesCount} scanned`;
        updateItemState(slotMeta.slotId, item.id, {
          status: 'success',
          progressPercent: 100,
          error: '',
          pageStatusText: `Extracted (${modeNote})`,
          parsedResult: extracted
        });
        return { ok: true, parsed: extracted };
      } catch (err) {
        if (abortRef.current || String(err?.message || '').includes('cancelled')) {
          updateItemState(slotMeta.slotId, item.id, { status: 'cancelled', progressPercent: 0 });
          return { ok: false, cancelled: true };
        }
        const msg = err?.message || 'PDF extraction failed.';
        updateItemState(slotMeta.slotId, item.id, { status: 'failed', progressPercent: 0, error: msg });
        return { ok: false, name: item.name, category: slotMeta.label, error: msg };
      }
    }

    // Standard Image Path
    updateItemState(slotMeta.slotId, item.id, { status: 'preprocessing', progressPercent: 10, error: '' });
    let prepResult = null;
    try {
      let exifMetadata = null;
      if ((parserCatId === 'geo_tagged_photo' || parserCatId === 'installation_photo') && typeof item.file.arrayBuffer === 'function') {
        try {
          const buf = await item.file.arrayBuffer();
          exifMetadata = extractExifGeoMetadata(buf);
        } catch {
          exifMetadata = null;
        }
      }

      prepResult = await preprocessImage(item.file);
      if (abortRef.current) {
        updateItemState(slotMeta.slotId, item.id, { status: 'cancelled', progressPercent: 0 });
        return { ok: false, cancelled: true };
      }

      updateItemState(slotMeta.slotId, item.id, { status: 'extracting', progressPercent: 25 });
      const activeLanguages = language || 'eng';
      const ocrOutput = await recognizeImage(prepResult.preprocessedUrl, {
        languages: activeLanguages,
        onProgress: (p) => {
          if (!abortRef.current) {
            updateItemState(slotMeta.slotId, item.id, {
              progressPercent: Math.min(99, 25 + Math.round(((p.progressPercent || 0) * 75) / 100))
            });
          }
        }
      });

      if (abortRef.current) {
        updateItemState(slotMeta.slotId, item.id, { status: 'cancelled', progressPercent: 0 });
        return { ok: false, cancelled: true };
      }

      const parsed = parseDocumentByCategory(
        parserCatId,
        ocrOutput.rawText,
        ocrOutput.confidence,
        { exifMetadata }
      );

      updateItemState(slotMeta.slotId, item.id, {
        status: 'success',
        progressPercent: 100,
        error: '',
        parsedResult: parsed
      });
      return { ok: true, parsed };
    } catch (err) {
      const msg = err?.message || 'OCR extraction failed.';
      updateItemState(slotMeta.slotId, item.id, { status: 'failed', progressPercent: 0, error: msg });
      return { ok: false, name: item.name, category: slotMeta.label, error: msg };
    } finally {
      if (prepResult) cleanupPreprocessResult(prepResult);
    }
  };

  /**
   * Direct Workflow:
   * Process all uploaded slots -> Merge Front/Back Aadhaar & Multi-Uploads by parserCategoryId
   * -> Directly populate canonical Quotation & DISCOM fields -> Close workspace.
   */
  const runDirectExtraction = async (onlyFailedOrIdle = false) => {
    const geminiConfig = getGeminiConfig();
    if (isFileProtocol && !geminiConfig.isConfigured) {
      setModalError(
        'Local OCR and PDF workers are unavailable when opening the standalone HTML file directly (file:// origin blocks Web Workers). Configure a Gemini API Key in Settings → Gemini AI OCR, or run via Vite / Firebase Hosting.'
      );
      return;
    }

    const inspectingAny = Object.values(uploadsBySlot)
      .flat()
      .some((it) => it?.status === 'inspecting');
    if (inspectingAny) {
      setModalError('Please wait a moment for PDF page inspection to finish.');
      return;
    }

    const tasks = [];
    for (const slot of ALL_UPLOAD_SLOTS) {
      const list = uploadsBySlot[slot.slotId] || [];
      for (const item of list) {
        if (!slot.requiresOcr) continue;
        if (onlyFailedOrIdle && item.status === 'success') continue;
        tasks.push({ slot, item });
      }
    }

    const installPhotos = (uploadsBySlot.installation_photo || []).map((p) => ({
      name: p.name,
      size: p.size
    }));

    if (tasks.length === 0 && installPhotos.length > 0) {
      if (onUpdateSessionPhotos) onUpdateSessionPhotos(installPhotos);
      onExtractionComplete({
        updatedQuotation: currentQuotation,
        summary: {
          docsProcessed: installPhotos.length,
          failedDocs: [],
          fieldsAutoFilled: 0,
          fieldsNeedingVerification: 0,
          autoFilledPaths: [],
          verifyPaths: [],
          unmappedInfo: [
            {
              key: 'installationPhotosCount',
              label: 'Installation Photographs (Session Only)',
              value: `${installPhotos.length} photo(s) attached temporarily`,
              sourceDocument: 'Installation Photo'
            }
          ],
          unfamiliarNotes: []
        }
      });
      onClose();
      return;
    }

    if (tasks.length === 0) {
      setModalError('Please upload at least one document before clicking Extract & Auto-Fill.');
      return;
    }

    abortRef.current = false;
    setIsProcessing(true);
    setModalError('');

    // Fast Path: Batched Gemini AI Extraction (1 API call for all uploaded documents)
    if (geminiConfig.isConfigured) {
      try {
        setOverallProgress({
          current: 1,
          total: 1,
          activeLabel: `Gemini AI extracting ${tasks.length} document(s) in 1 batch...`
        });
        for (const { slot, item } of tasks) {
          updateItemState(slot.slotId, item.id, {
            status: 'extracting',
            progressPercent: 50,
            error: '',
            pageStatusText: 'Reading via Gemini AI...'
          });
        }

        const slotEntriesMap = new Map();
        for (const { slot, item } of tasks) {
          const catKey = slot.parserCategoryId;
          if (!slotEntriesMap.has(catKey)) {
            slotEntriesMap.set(catKey, {
              slot: { ...slot, categoryId: catKey },
              items: []
            });
          }
          slotEntriesMap.get(catKey).items.push(item);
        }

        const { parsedByCategory, crossDocumentAnalysis } = await extractDocumentsWithGemini(
          Array.from(slotEntriesMap.values()),
          { apiKey: geminiConfig.apiKey, model: geminiConfig.model }
        );

        for (const { slot, item } of tasks) {
          updateItemState(slot.slotId, item.id, {
            status: 'success',
            progressPercent: 100,
            error: '',
            pageStatusText: 'Extracted via Gemini AI'
          });
        }

        if (installPhotos.length > 0 && onUpdateSessionPhotos) {
          onUpdateSessionPhotos(installPhotos);
        }

        const { updatedQuotation, summary } = directApplyAutofillToQuotation(
          currentQuotation,
          parsedByCategory,
          {
            docsProcessedCount: tasks.length + installPhotos.length,
            failedDocs: [],
            installationPhotos: installPhotos
          }
        );

        const aiMismatchNotes = (crossDocumentAnalysis?.mismatches || []).length > 0
          ? [{
              categoryId: 'ai_analysis',
              documentLabel: 'AI Cross-Document Verification',
              lines: crossDocumentAnalysis.mismatches
            }]
          : [];

        setIsProcessing(false);
        onExtractionComplete({
          updatedQuotation,
          summary: {
            ...summary,
            extractionEngine: 'gemini-ai',
            aiAnalysis: crossDocumentAnalysis,
            unfamiliarNotes: [...(summary?.unfamiliarNotes || []), ...aiMismatchNotes]
          }
        });
        onClose();
        return;
      } catch (geminiErr) {
        if (isFileProtocol) {
          for (const { slot, item } of tasks) {
            updateItemState(slot.slotId, item.id, {
              status: 'failed',
              progressPercent: 0,
              error: geminiErr?.message || 'Gemini extraction failed.'
            });
          }
          setIsProcessing(false);
          setModalError(`Gemini AI error: ${geminiErr?.message || 'Extraction failed.'}`);
          return;
        }
        // Automatic fallback to local PDF.js + Tesseract OCR
        setModalError(`Gemini AI unavailable (${geminiErr?.message || 'fallback'}), running local OCR...`);
        var geminiFallbackReason = geminiErr?.message || 'Gemini AI unavailable';
      }
    }

    const parsedPerCat = {};
    const failedDocs = [];
    let docsProcessedCount = 0;

    for (let i = 0; i < tasks.length; i++) {
      if (abortRef.current) break;
      const { slot, item } = tasks[i];
      setOverallProgress({
        current: i + 1,
        total: tasks.length,
        activeLabel: `${slot.label} (${item.name})`
      });

      const outcome = await processSingleItem(slot, item);
      if (outcome?.cancelled) break;

      if (outcome?.ok && outcome.parsed) {
        docsProcessedCount++;
        const parserCatId = slot.parserCategoryId;
        if (!parsedPerCat[parserCatId]) parsedPerCat[parserCatId] = [];
        parsedPerCat[parserCatId].push(outcome.parsed);
      } else if (outcome && !outcome.ok) {
        failedDocs.push({ name: outcome.name, category: outcome.category, error: outcome.error });
      }
    }

    const cancelled = abortRef.current;
    setIsProcessing(false);

    if (cancelled) return;

    // Include previously succeeded items if running a partial retry
    for (const slot of ALL_UPLOAD_SLOTS) {
      if (!slot.requiresOcr) continue;
      const list = uploadsBySlot[slot.slotId] || [];
      for (const item of list) {
        if (onlyFailedOrIdle && item.status === 'success' && item.parsedResult) {
          const parserCatId = slot.parserCategoryId;
          if (!parsedPerCat[parserCatId]) parsedPerCat[parserCatId] = [];
          parsedPerCat[parserCatId].push(item.parsedResult);
          docsProcessedCount++;
        }
      }
    }

    const aggregatedByCategory = {};
    for (const [catId, list] of Object.entries(parsedPerCat)) {
      if (list.length > 0) {
        aggregatedByCategory[catId] = aggregateCategoryExtractions(catId, list);
      }
    }

    if (docsProcessedCount === 0 && failedDocs.length > 0 && installPhotos.length === 0) {
      setModalError(`Could not extract any document (${failedDocs[0].error}). Replace or retry failed files.`);
      return;
    }

    if (installPhotos.length > 0 && onUpdateSessionPhotos) {
      onUpdateSessionPhotos(installPhotos);
    }

    const { updatedQuotation, summary } = directApplyAutofillToQuotation(
      currentQuotation,
      aggregatedByCategory,
      {
        docsProcessedCount: docsProcessedCount + installPhotos.length,
        failedDocs,
        installationPhotos: installPhotos
      }
    );

    onExtractionComplete({
      updatedQuotation,
      summary: {
        ...summary,
        extractionEngine: 'local-ocr',
        ...(typeof geminiFallbackReason === 'string' && geminiFallbackReason
          ? { fallbackReason: geminiFallbackReason }
          : {})
      }
    });
    onClose();
  };

  const handleRetrySingle = async (slotMeta, item) => {
    if (isFileProtocol || isProcessing) return;
    if (item.kind === 'pdf' && !item.pdfMeta) {
      await inspectQueuedPdf(slotMeta.slotId, item);
      return;
    }
    await runDirectExtraction(true);
  };

  const handleCancelProcessing = async () => {
    abortRef.current = true;
    setIsProcessing(false);
    await terminateOcrWorker();
  };

  const totalUploadedCount = Object.values(uploadsBySlot).reduce((sum, arr) => sum + (arr?.length || 0), 0);
  const failedCount = Object.values(uploadsBySlot)
    .flat()
    .filter((it) => it?.status === 'failed').length;

  const modalContent = (
    <div
      className="fixed inset-0 z-[120] bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Auto-Fill from Documents"
    >
      <div className="bg-white w-full max-w-6xl xl:max-w-7xl h-[90vh] max-h-[860px] rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Workspace Header */}
        <div className="px-5 py-3.5 bg-[#0b132b] text-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-300">
              <Sparkles size={19} />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black tracking-wide uppercase">
                AUTO-FILL FROM DOCUMENTS
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-300 flex items-center gap-1.5 mt-0.5">
                <ShieldCheck size={13} className="text-emerald-400 shrink-0" />
                <span>
                  Upload available documents below to automatically fill customer, technical, and DISCOM details locally inside your browser.
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
              getGeminiConfig().isConfigured
                ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                : 'bg-white/10 text-slate-300 border-white/15'
            }`}>
              <Sparkles size={12} className="text-amber-300" />
              <span>{getGeminiConfig().isConfigured ? 'Gemini AI (1-Call Batch)' : 'Local OCR (No API Key)'}</span>
            </span>

            <div className="hidden md:flex items-center gap-2 bg-white/10 border border-white/15 rounded-lg px-2.5 py-1.5">
              <label className="text-[11px] font-semibold text-slate-200">OCR Script:</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                disabled={isProcessing}
                className="px-2 py-0.5 text-xs font-bold bg-[#0b132b] text-amber-300 border border-white/20 rounded focus:outline-none"
              >
                <option value="eng">{SUPPORTED_OCR_LANGUAGES.eng}</option>
                <option value="eng+tel">English + Telugu</option>
                <option value="eng+hin">English + Hindi</option>
              </select>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
              aria-label="Close Auto-Fill from Documents"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Notices & Overall Extraction Progress */}
        {isFileProtocol && (
          <div className="mx-5 mt-3 p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-900 flex items-start gap-2 shrink-0">
            <Info size={16} className="shrink-0 mt-0.5 text-amber-700" />
            <div>
              <strong>Standalone Offline HTML Mode (`file://`):</strong> Browser security rules block PDF.js and Tesseract.js Web Workers from local disk paths (`Origin: null`). Close this workspace to enter fields manually, or open via Vite, Vercel, or Firebase Hosting for local PDF &amp; OCR extraction.
            </div>
          </div>
        )}

        {modalError && (
          <div className="mx-5 mt-3 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 flex items-center gap-2 shrink-0">
            <AlertCircle size={15} className="shrink-0 text-red-600" />
            <span>{modalError}</span>
          </div>
        )}

        {isProcessing && (
          <div className="mx-5 mt-3 p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 shrink-0">
            <div className="flex items-center justify-between text-xs font-bold text-slate-800">
              <span className="flex items-center gap-2 truncate">
                <Loader2 size={14} className="animate-spin text-amber-600 shrink-0" />
                <span>
                  Extracting {overallProgress.current} of {overallProgress.total}: {overallProgress.activeLabel}
                </span>
              </span>
              <button
                type="button"
                onClick={handleCancelProcessing}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-100 hover:bg-red-200 text-red-800 text-[11px] font-bold cursor-pointer shrink-0"
              >
                <Ban size={12} />
                <span>Stop</span>
              </button>
            </div>
            <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0b132b] transition-all duration-200"
                style={{
                  width: overallProgress.total > 0
                    ? `${Math.round((overallProgress.current / overallProgress.total) * 100)}%`
                    : '0%'
                }}
              />
            </div>
          </div>
        )}

        {/* Scrollable 4-Section 11-Card Upload Workspace */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-7 bg-slate-50/70">
          {/* Mobile OCR language strip + quick tip */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-600">
            <span>
              Upload whichever documents you have on hand (every card is <strong>optional</strong> — even an Electricity Bill alone works).
            </span>
            <div className="flex md:hidden items-center gap-2">
              <label className="text-xs font-semibold text-slate-700">OCR Script:</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                disabled={isProcessing}
                className="px-2 py-1 text-xs font-semibold bg-white border border-slate-300 rounded-lg"
              >
                <option value="eng">English</option>
                <option value="eng+tel">English + Telugu</option>
                <option value="eng+hin">English + Hindi</option>
              </select>
            </div>
          </div>

          {UPLOAD_SECTIONS.map((section) => (
            <section key={section.id} className="space-y-3" aria-label={section.title}>
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-2">
                <h3 className="text-xs font-black tracking-widest text-slate-900 uppercase">
                  {section.title}
                </h3>
                <span className="text-[11px] text-slate-500">{section.subtitle}</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {section.slots.map((slot) => {
                  const IconComp = SLOT_ICONS[slot.iconKey] || FileText;
                  const items = uploadsBySlot[slot.slotId] || [];
                  const hasSelectedFiles = items.length > 0;
                  const isDragOver = dragOverSlot === slot.slotId;
                  const acceptStr = slot.requiresOcr
                    ? '.pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp'
                    : '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';

                  return (
                    <div
                      key={slot.slotId}
                      data-upload-slot={slot.slotId}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverSlot(slot.slotId);
                      }}
                      onDragLeave={() => setDragOverSlot(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOverSlot(null);
                        if (!isProcessing) handleAddFiles(slot, e.dataTransfer.files);
                      }}
                      className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition bg-white shadow-2xs ${
                        isDragOver
                          ? 'border-amber-500 ring-2 ring-amber-200 bg-amber-50/30'
                          : hasSelectedFiles
                          ? 'border-emerald-300'
                          : 'border-slate-200'
                      }`}
                    >
                      {/* Card Header */}
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`p-2 rounded-lg shrink-0 ${
                                hasSelectedFiles
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-slate-100 text-slate-700 border border-slate-200'
                              }`}
                            >
                              <IconComp size={16} />
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-xs font-extrabold text-slate-900 truncate">
                                {slot.label}
                              </h4>
                              <p className="text-[10px] font-medium text-slate-500">
                                {slot.supportedFormatsText}
                              </p>
                            </div>
                          </div>

                          {hasSelectedFiles && (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-300 shrink-0"
                              title="File selected successfully and queued for automatic parsing"
                            >
                              <CheckCircle2 size={11} />
                              <span>
                                {slot.multiple ? `${items.length} Selected` : 'File Selected'}
                              </span>
                            </span>
                          )}
                        </div>

                        <p className="text-[11px] text-slate-500 leading-snug">
                          {slot.description}
                        </p>
                      </div>

                      {/* Dashed Dropzone OR Selected File Preview List */}
                      {items.length === 0 ? (
                        <label
                          className={`border-2 border-dashed rounded-xl py-4 px-3 flex flex-col items-center justify-center text-center gap-2 transition cursor-pointer ${
                            isDragOver
                              ? 'border-amber-500 bg-amber-50/40'
                              : 'border-slate-300 hover:border-slate-400 bg-slate-50/70'
                          }`}
                        >
                          <FileImage size={20} className="text-slate-400" />
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0b132b] hover:bg-slate-800 text-white text-[11px] font-bold shadow-2xs">
                            <Upload size={12} />
                            <span>{slot.buttonLabel}</span>
                          </span>
                          <span className="text-[10px] text-slate-400">
                            or drag &amp; drop here
                          </span>
                          <input
                            type="file"
                            accept={acceptStr}
                            multiple={slot.multiple}
                            disabled={isProcessing}
                            onChange={(e) => {
                              handleAddFiles(slot, e.target.files);
                              e.target.value = '';
                            }}
                            className="hidden"
                          />
                        </label>
                      ) : (
                        <div className="space-y-2.5">
                          {items.map((item) => {
                            const selectedCount = (item.pdfMeta?.pages || []).filter((p) => p.selected).length;

                            return (
                              <div
                                key={item.id}
                                className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2"
                              >
                                <div className="flex items-center gap-2.5">
                                  {item.kind === 'pdf' ? (
                                    <div className="w-11 h-11 rounded border border-red-200 bg-red-50 flex flex-col items-center justify-center shrink-0 text-red-700">
                                      <FileText size={16} />
                                      <span className="text-[8px] font-black uppercase">PDF</span>
                                    </div>
                                  ) : (
                                    <img
                                      src={item.previewUrl}
                                      alt={item.name}
                                      className="w-11 h-11 rounded object-cover border border-slate-200 shrink-0 bg-white"
                                    />
                                  )}

                                  <div className="flex-1 min-w-0 space-y-0.5">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[11px] font-bold text-slate-800 truncate" title={item.name}>
                                        {item.name}
                                      </span>
                                      <span className="text-[10px] font-mono text-slate-500 shrink-0">
                                        {(item.size / 1024).toFixed(0)} KB
                                      </span>
                                    </div>

                                    <div className="flex items-center gap-1.5 text-[10.5px] flex-wrap">
                                      {item.status === 'inspecting' && (
                                        <span className="text-indigo-700 font-semibold flex items-center gap-1">
                                          <Loader2 size={10} className="animate-spin" />
                                          Inspecting PDF pages...
                                        </span>
                                      )}
                                      {item.status === 'idle' && (
                                        <span className="text-emerald-700 font-semibold">
                                          {item.kind === 'pdf' && item.pdfMeta
                                            ? `${item.pdfMeta.modeSummary} • ${selectedCount}/${item.pdfMeta.numPages} page(s)`
                                            : 'Ready for extraction'}
                                        </span>
                                      )}
                                      {(item.status === 'preprocessing' || item.status === 'extracting') && (
                                        <span className="text-amber-700 font-semibold flex items-center gap-1">
                                          <Loader2 size={10} className="animate-spin" />
                                          {item.kind === 'pdf'
                                            ? `${item.pageStatusText || 'Processing PDF...'} (${item.progressPercent}%)`
                                            : item.status === 'preprocessing'
                                            ? 'Enhancing...'
                                            : `OCR ${item.progressPercent}%`}
                                        </span>
                                      )}
                                      {item.status === 'success' && (
                                        <span className="text-emerald-700 font-bold flex items-center gap-1">
                                          <CheckCircle2 size={11} />
                                          {item.kind === 'pdf'
                                            ? `${item.pageStatusText} — ${Object.keys(item.parsedResult?.fields || {}).length} fields`
                                            : `Extracted (${Object.keys(item.parsedResult?.fields || {}).length} fields)`}
                                        </span>
                                      )}
                                      {item.status === 'preview-only' && (
                                        <span className="text-emerald-700 font-semibold">
                                          Attached for session preview
                                        </span>
                                      )}
                                      {item.status === 'cancelled' && (
                                        <span className="text-amber-700 font-semibold">Cancelled</span>
                                      )}
                                      {item.status === 'failed' && (
                                        <span className="text-red-700 font-semibold break-words" title={item.error}>
                                          Failed: {item.error}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                {/* Replace / Retry / Remove Row */}
                                <div className="flex items-center justify-end gap-1.5 border-t border-slate-200/80 pt-1.5">
                                  {item.status === 'failed' && (
                                    <button
                                      type="button"
                                      disabled={isProcessing}
                                      onClick={() => handleRetrySingle(slot, item)}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-bold cursor-pointer"
                                      title="Retry extraction"
                                    >
                                      <RefreshCw size={10} />
                                      <span>Retry</span>
                                    </button>
                                  )}

                                  <label className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-[10px] font-bold cursor-pointer">
                                    <Upload size={10} />
                                    <span>Replace</span>
                                    <input
                                      type="file"
                                      accept={acceptStr}
                                      multiple={false}
                                      disabled={isProcessing}
                                      onChange={(e) => {
                                        handleAddFiles(slot, e.target.files, { replaceItemId: item.id });
                                        e.target.value = '';
                                      }}
                                      className="hidden"
                                    />
                                  </label>

                                  <button
                                    type="button"
                                    disabled={isProcessing}
                                    onClick={() => handleRemoveItem(slot.slotId, item.id)}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white hover:bg-red-50 border border-slate-300 hover:border-red-300 text-slate-600 hover:text-red-700 text-[10px] font-bold cursor-pointer"
                                    title="Remove file"
                                  >
                                    <Trash2 size={10} />
                                    <span>Remove</span>
                                  </button>
                                </div>

                                {/* PDF Page Picker (Multi-Page PDFs) */}
                                {item.kind === 'pdf' && item.pdfMeta?.pages?.length > 0 && (
                                  <div className="border-t border-slate-200 pt-2 space-y-1.5">
                                    <div className="flex items-center justify-between text-[10px]">
                                      <span className="font-bold text-slate-600">
                                        Select Pages ({selectedCount}/{item.pdfMeta.numPages})
                                      </span>
                                      <div className="flex items-center gap-2">
                                        <button
                                          type="button"
                                          disabled={isProcessing}
                                          onClick={() => handleSelectAllPdfPages(slot.slotId, item.id, true)}
                                          className="font-bold text-slate-700 hover:underline cursor-pointer"
                                        >
                                          Select All
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isProcessing}
                                          onClick={() => handleSelectAllPdfPages(slot.slotId, item.id, false)}
                                          className="font-semibold text-slate-500 hover:underline cursor-pointer"
                                        >
                                          Clear
                                        </button>
                                      </div>
                                    </div>

                                    <div className="flex gap-2 overflow-x-auto pb-1">
                                      {item.pdfMeta.pages.map((pg) => (
                                        <label
                                          key={pg.pageNumber}
                                          className={`flex flex-col items-center p-1 rounded border shrink-0 w-16 cursor-pointer transition ${
                                            pg.selected
                                              ? 'border-slate-900 bg-white shadow-2xs'
                                              : 'border-slate-200 bg-slate-100 opacity-65'
                                          }`}
                                        >
                                          <div className="w-full flex items-center justify-between mb-1">
                                            <input
                                              type="checkbox"
                                              checked={Boolean(pg.selected)}
                                              disabled={isProcessing}
                                              onChange={() => handleTogglePdfPage(slot.slotId, item.id, pg.pageNumber)}
                                              className="h-3 w-3 cursor-pointer"
                                            />
                                            <span
                                              className={`text-[8px] font-bold px-1 rounded ${
                                                pg.hasSelectableText
                                                  ? 'bg-emerald-100 text-emerald-800'
                                                  : 'bg-amber-100 text-amber-800'
                                              }`}
                                            >
                                              {pg.hasSelectableText ? 'Text' : 'Scan'}
                                            </span>
                                          </div>
                                          {pg.previewUrl ? (
                                            <img
                                              src={pg.previewUrl}
                                              alt={`Page ${pg.pageNumber}`}
                                              className="w-12 h-16 object-contain border border-slate-200 bg-white rounded-xs"
                                            />
                                          ) : (
                                            <div className="w-12 h-16 flex items-center justify-center border border-slate-200 bg-slate-50 text-[9px] text-slate-400">
                                              P{pg.pageNumber}
                                            </div>
                                          )}
                                          <span className="text-[9px] font-bold text-slate-700 mt-0.5">
                                            P{pg.pageNumber}
                                          </span>
                                        </label>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}

                          {/* Add More Button for Multi-File Cards */}
                          {slot.multiple && (
                            <label className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-dashed border-slate-300 hover:border-slate-400 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer">
                              <Upload size={12} />
                              <span>{slot.buttonLabel}</span>
                              <input
                                type="file"
                                accept={acceptStr}
                                multiple
                                disabled={isProcessing}
                                onChange={(e) => {
                                  handleAddFiles(slot, e.target.files);
                                  e.target.value = '';
                                }}
                                className="hidden"
                              />
                            </label>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        {/* Sticky Bottom Action Bar */}
        <div className="px-5 py-3.5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-800 text-xs font-extrabold border border-slate-200">
              <span>Documents Uploaded:</span>
              <span className="text-amber-700">{totalUploadedCount}</span>
            </span>

            <button
              type="button"
              disabled={totalUploadedCount === 0 || isProcessing}
              onClick={handleClearAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <Trash2 size={14} />
              <span>Clear All</span>
            </button>

            {failedCount > 0 && !isProcessing && (
              <button
                type="button"
                onClick={() => runDirectExtraction(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-amber-100 hover:bg-amber-200 text-amber-900 cursor-pointer"
              >
                <RefreshCw size={14} />
                <span>Retry Failed ({failedCount})</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={totalUploadedCount === 0 || isProcessing}
              onClick={() => runDirectExtraction(false)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-extrabold bg-[#0b132b] hover:bg-slate-800 text-amber-300 shadow disabled:opacity-40 cursor-pointer"
            >
              {isProcessing ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
              <span>Extract &amp; Auto-Fill</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalContent, document.body)
    : modalContent;
};
