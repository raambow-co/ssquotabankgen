import React from 'react';
import { Check, AlertTriangle, Sparkles } from 'lucide-react';
import { getFieldVisualStatus, getSmartInputToneClasses } from '../utils/documentValidation';

/**
 * Reusable Field Label + Accessibility Status Pill + Yellow Verification / Conflict Popover
 * Displays:
 *  - Green ("Auto-filled") for reliable OCR/PDF extraction
 *  - Yellow ("Verify") for uncertain/conflicting values with reason, Confirm button, and alternative values
 *  - Orange ("Required") for missing required inputs
 *  - Normal for manual/confirmed entries
 */
export const SmartFieldLabel = ({
  fieldPath,
  label,
  required = false,
  quotation,
  onMarkVerified,
  onUseAlternative,
  rightSlot = null
}) => {
  const { tone, badgeLabel, meta } = getFieldVisualStatus(fieldPath, quotation);

  return (
    <div className="mb-1 space-y-1">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <label className="font-semibold text-slate-700 flex items-center gap-1">
          <span>{label}</span>
          {required && <span className="text-red-500">*</span>}
        </label>

        <div className="flex items-center gap-1.5">
          {rightSlot}

          {tone === 'green' && (
            <span
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200"
              title={`Auto-filled from ${meta?.sourceDocument || 'document'} (${meta?.ocrConfidence ?? '--'}% extraction clarity). Verify values before finalizing.`}
            >
              <Sparkles size={10} />
              <span>{badgeLabel}</span>
            </span>
          )}

          {tone === 'yellow' && (
            <span
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300"
              title={meta?.reason || 'Extracted value needs manual verification'}
            >
              <AlertTriangle size={10} />
              <span>{badgeLabel}</span>
              {onMarkVerified && (
                <button
                  type="button"
                  onClick={() => onMarkVerified(fieldPath)}
                  className="ml-1 inline-flex items-center gap-0.5 px-1 py-0.2 rounded bg-amber-700 hover:bg-amber-800 text-white text-[9px] font-extrabold cursor-pointer"
                  title="Confirm current value as verified"
                >
                  <Check size={9} />
                  <span>Confirm</span>
                </button>
              )}
            </span>
          )}

          {tone === 'orange' && (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-orange-50 text-orange-800 border border-orange-300">
              {badgeLabel}
            </span>
          )}
        </div>
      </div>

      {tone === 'yellow' && (meta?.reason || (meta?.alternatives && meta.alternatives.length > 0)) && (
        <div className="text-[10.5px] bg-amber-50 border border-amber-200 rounded-md px-2 py-1 text-amber-900 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span>
              <strong>{meta.sourceDocument ? `${meta.sourceDocument}: ` : ''}</strong>
              {meta.reason || 'Please verify this value.'}
            </span>
          </div>
          {Array.isArray(meta.alternatives) && meta.alternatives.length > 0 && onUseAlternative && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[10px] font-semibold text-amber-800">Detected options:</span>
              {meta.alternatives.map((alt, i) => (
                <button
                  key={`${alt.sourceDocument}-${i}`}
                  type="button"
                  onClick={() => onUseAlternative(fieldPath, alt.value)}
                  className="px-1.5 py-0.5 rounded bg-white hover:bg-amber-100 border border-amber-300 text-[10px] font-medium text-slate-800 cursor-pointer"
                  title={`Use value from ${alt.sourceDocument}`}
                >
                  <strong className="text-amber-900">{alt.sourceDocument}:</strong> {alt.value}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export function useFieldToneClass(fieldPath, quotation, baseClass = 'w-full px-3 py-2 border rounded-lg text-slate-900 focus:outline-none') {
  const { tone } = getFieldVisualStatus(fieldPath, quotation);
  return `${baseClass} ${getSmartInputToneClasses(tone)}`;
}
