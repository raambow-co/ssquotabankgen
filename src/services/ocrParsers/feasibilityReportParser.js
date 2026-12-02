/**
 * Feasibility Report Parser (Brick 2.2)
 * Parses detailed DISCOM Technical Feasibility / Inspection reports including
 * DTR details, pole numbers, sanction dates, and fallback manual-review text lines.
 */

import { cleanWhitespace, splitNormalizedLines, scrubSensitiveIds } from './ocrNormalizer.js';
import { validateNonEmptyText, combineFieldValidation } from './ocrValidator.js';
import { extractCommonFeasibility } from './feasibilityParser.js';

export function parseFeasibilityReport(rawText = '', ocrConfidence = 0) {
  const base = extractCommonFeasibility(
    rawText,
    ocrConfidence,
    'feasibility_report',
    'Feasibility Report'
  );

  const lines = splitNormalizedLines(scrubSensitiveIds(rawText));

  for (const line of lines) {
    const poleMatch = line.match(/(?:POLE\s*(?:NO|NUMBER)|DTR\s*\/\s*POLE)\s*[:=\-]?\s*([A-Z0-9\-\/]{2,24})/i);
    if (poleMatch && poleMatch[1] && !base.fields.poleNumber) {
      const poleVal = cleanWhitespace(poleMatch[1]);
      base.fields.poleNumber = {
        value: poleVal,
        confidence: ocrConfidence,
        validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(poleVal, 1, 'Pole number'))
      };
    }

    const dtrMatch = line.match(/(?:DTR\s*(?:CAP(?:ACITY)?|CODE|NAME)?|TRANSFORMER)\s*[:=\-]?\s*([A-Za-z0-9\s\-\/().]{2,35})/i);
    if (dtrMatch && dtrMatch[1] && !base.fields.dtrDetails) {
      const dtrVal = cleanWhitespace(dtrMatch[1]);
      base.fields.dtrDetails = {
        value: dtrVal,
        confidence: ocrConfidence,
        validation: combineFieldValidation(ocrConfidence, validateNonEmptyText(dtrVal, 2, 'DTR info')),
        unmapped: true
      };
    }
  }

  return base;
}
