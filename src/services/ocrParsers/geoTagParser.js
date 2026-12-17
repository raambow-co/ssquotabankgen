/**
 * Geo-Tagged Photo Parser (Brick 2.2)
 * Extracts Latitude, Longitude, Date, and Time from:
 *   1. JPEG EXIF GPS IFD & DateTime tags (in-memory pure JS parser, zero external dependencies)
 *   2. Printed watermark text via OCR (decimal or DMS coordinates + timestamps)
 * Strictly never invents coordinates if none exist.
 */

import { cleanWhitespace, normalizeDate, normalizeCoordinateString } from './ocrNormalizer.js';
import { validateCoordinate, validateNonEmptyText, combineFieldValidation, makeValidation } from './ocrValidator.js';

function readAscii(view, offset, length) {
  let out = '';
  const end = Math.min(view.byteLength, offset + length);
  for (let i = offset; i < end; i++) {
    const ch = view.getUint8(i);
    if (ch === 0) break;
    out += String.fromCharCode(ch);
  }
  return out.trim();
}

function readRational(view, offset, littleEndian) {
  if (offset + 8 > view.byteLength) return 0;
  const num = view.getUint32(offset, littleEndian);
  const den = view.getUint32(offset + 4, littleEndian);
  return den ? num / den : 0;
}

function dmsToDecimal(d, m, s, ref) {
  const dec = (Number(d) || 0) + (Number(m) || 0) / 60 + (Number(s) || 0) / 3600;
  if (!Number.isFinite(dec)) return null;
  const upperRef = String(ref || '').toUpperCase();
  return upperRef === 'S' || upperRef === 'W' ? -dec : dec;
}

/**
 * Extract GPS latitude/longitude & date/time from raw JPEG ArrayBuffer EXIF APP1 header.
 * Returns { latitude, longitude, date, time } with empty strings if absent.
 */
export function extractExifGeoMetadata(arrayBuffer) {
  const empty = { latitude: '', longitude: '', date: '', time: '', source: 'exif' };
  if (!arrayBuffer || arrayBuffer.byteLength < 12) return empty;

  const view = new DataView(arrayBuffer);
  // JPEG SOI 0xFFD8
  if (view.getUint16(0, false) !== 0xFFD8) return empty;

  let offset = 2;
  while (offset + 4 < view.byteLength) {
    if (view.getUint8(offset) !== 0xFF) break;
    const marker = view.getUint8(offset + 1);
    if (marker === 0xDA || marker === 0xD9) break; // SOS / EOI
    const segLen = view.getUint16(offset + 2, false);
    if (segLen < 2) break;

    if (marker === 0xE1 && offset + 10 < view.byteLength) {
      // Check "Exif\0\0"
      if (
        view.getUint8(offset + 4) === 0x45 &&
        view.getUint8(offset + 5) === 0x78 &&
        view.getUint8(offset + 6) === 0x69 &&
        view.getUint8(offset + 7) === 0x66
      ) {
        const tiffStart = offset + 10;
        if (tiffStart + 8 > view.byteLength) return empty;
        const endianMark = view.getUint16(tiffStart, false);
        const littleEndian = endianMark === 0x4949; // 'II' vs 'MM'
        const ifd0Rel = view.getUint32(tiffStart + 4, littleEndian);
        const ifd0Offset = tiffStart + ifd0Rel;

        const readIfd = (ifdPos) => {
          const tags = {};
          if (ifdPos + 2 > view.byteLength) return tags;
          const count = view.getUint16(ifdPos, littleEndian);
          for (let i = 0; i < count; i++) {
            const entry = ifdPos + 2 + i * 12;
            if (entry + 12 > view.byteLength) break;
            const tag = view.getUint16(entry, littleEndian);
            const type = view.getUint16(entry + 2, littleEndian);
            const numValues = view.getUint32(entry + 4, littleEndian);
            const valOffsetField = entry + 8;

            const typeByteSizes = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1 };
            const unitSize = typeByteSizes[type] || 1;
            const totalBytes = numValues * unitSize;
            const dataPtr = totalBytes <= 4 ? valOffsetField : tiffStart + view.getUint32(valOffsetField, littleEndian);
            if (dataPtr + totalBytes > view.byteLength) continue;

            if (type === 2) {
              tags[tag] = readAscii(view, dataPtr, totalBytes);
            } else if (type === 4 && numValues === 1) {
              tags[tag] = view.getUint32(valOffsetField, littleEndian);
            } else if (type === 5) {
              const vals = [];
              for (let k = 0; k < numValues; k++) {
                vals.push(readRational(view, dataPtr + k * 8, littleEndian));
              }
              tags[tag] = vals;
            }
          }
          return tags;
        };

        const ifd0 = readIfd(ifd0Offset);
        let dateStr = '';
        let timeStr = '';

        // DateTime tag 0x0132 or ExifIFD 0x8769 -> DateTimeOriginal 0x9003
        const exifPtr = ifd0[0x8769];
        const exifTags = exifPtr ? readIfd(tiffStart + exifPtr) : {};
        const dtRaw = exifTags[0x9003] || ifd0[0x0132] || '';
        const dtMatch = String(dtRaw).match(/^(\d{4}):(\d{2}):(\d{2})\s+(\d{2}:\d{2}(?::\d{2})?)/);
        if (dtMatch) {
          dateStr = `${dtMatch[3]}-${dtMatch[2]}-${dtMatch[1]}`;
          timeStr = dtMatch[4];
        }

        const gpsPtr = ifd0[0x8825];
        if (gpsPtr) {
          const gps = readIfd(tiffStart + gpsPtr);
          const latRef = gps[0x0001] || 'N';
          const latVals = gps[0x0002];
          const lonRef = gps[0x0003] || 'E';
          const lonVals = gps[0x0004];
          const gpsDate = gps[0x001D];

          if (!dateStr && gpsDate) {
            const gd = String(gpsDate).match(/^(\d{4}):(\d{2}):(\d{2})$/);
            if (gd) dateStr = `${gd[3]}-${gd[2]}-${gd[1]}`;
          }

          let latitude = '';
          let longitude = '';
          if (Array.isArray(latVals) && latVals.length >= 3) {
            const latDec = dmsToDecimal(latVals[0], latVals[1], latVals[2], latRef);
            if (latDec !== null && Math.abs(latDec) > 0) {
              latitude = normalizeCoordinateString(latDec, 'lat');
            }
          }
          if (Array.isArray(lonVals) && lonVals.length >= 3) {
            const lonDec = dmsToDecimal(lonVals[0], lonVals[1], lonVals[2], lonRef);
            if (lonDec !== null && Math.abs(lonDec) > 0) {
              longitude = normalizeCoordinateString(lonDec, 'lon');
            }
          }

          return { latitude, longitude, date: dateStr, time: timeStr, source: 'exif' };
        }

        return { latitude: '', longitude: '', date: dateStr, time: timeStr, source: 'exif' };
      }
    }
    offset += 2 + segLen;
  }

  return empty;
}

export function parseGeoTaggedPhoto(
  rawText = '',
  ocrConfidence = 0,
  exifMetadata = null,
  { categoryId = 'geo_tagged_photo', documentLabel = 'Geo-Tagged Photo' } = {}
) {
  const text = String(rawText || '');

  let latitude = exifMetadata?.latitude || '';
  let longitude = exifMetadata?.longitude || '';
  let date = exifMetadata?.date || '';
  let time = exifMetadata?.time || '';

  // OCR fallback for printed GPS Camera watermarks if EXIF lacked coordinates
  if (!latitude) {
    const latDms = text.match(/(?:LAT(?:ITUDE)?\.?\s*[:=\-]?\s*)?(\d{1,2})[°\s]+(\d{1,2})['′\s]+(\d{1,2}(?:\.\d+)?)["″\s]*([NS])\b/i);
    if (latDms) {
      const dec = dmsToDecimal(latDms[1], latDms[2], latDms[3], latDms[4]);
      if (dec !== null) latitude = normalizeCoordinateString(dec, 'lat');
    } else {
      const latDec =
        text.match(/(?:LAT(?:ITUDE)?\.?\s*[:=\-]?\s*)(-?\d{1,2}\.\d{3,8})\s*°?\s*([NS])?/i) ||
        text.match(/\b(-?\d{1,2}\.\d{3,8})\s*°?\s*([NS])\b/i);
      if (latDec) {
        const raw = parseFloat(latDec[1]);
        const signed = latDec[2]?.toUpperCase() === 'S' ? -Math.abs(raw) : raw;
        latitude = normalizeCoordinateString(signed, 'lat');
      }
    }
  }

  if (!longitude) {
    const lonDms = text.match(/(?:(?:LON(?:G(?:ITUDE)?)?\.?|LANG(?:ITUDE)?\.?|LNG\.?)\s*[:=\-]?\s*)?(\d{1,3})[°\s]+(\d{1,2})['′\s]+(\d{1,2}(?:\.\d+)?)["″\s]*([EW])\b/i);
    if (lonDms) {
      const dec = dmsToDecimal(lonDms[1], lonDms[2], lonDms[3], lonDms[4]);
      if (dec !== null) longitude = normalizeCoordinateString(dec, 'lon');
    } else {
      const lonDec =
        text.match(/(?:(?:LON(?:G(?:ITUDE)?)?\.?|LANG(?:ITUDE)?\.?|LNG\.?)\s*[:=\-]?\s*)(-?\d{1,3}\.\d{3,8})\s*°?\s*([EW])?/i) ||
        text.match(/\b(-?\d{1,3}\.\d{3,8})\s*°?\s*([EW])\b/i);
      if (lonDec) {
        const raw = parseFloat(lonDec[1]);
        const signed = lonDec[2]?.toUpperCase() === 'W' ? -Math.abs(raw) : raw;
        longitude = normalizeCoordinateString(signed, 'lon');
      }
    }
  }

  // Pair fallback for bare "17.385044, 78.486671" watermarks
  if (!latitude && !longitude) {
    const pair = text.match(/\b(-?\d{1,2}\.\d{4,8})\s*[,;\s]\s*(-?\d{1,3}\.\d{4,8})\b/);
    if (pair) {
      const latVal = parseFloat(pair[1]);
      const lonVal = parseFloat(pair[2]);
      if (Math.abs(latVal) <= 90 && Math.abs(lonVal) <= 180) {
        latitude = normalizeCoordinateString(latVal, 'lat');
        longitude = normalizeCoordinateString(lonVal, 'lon');
      }
    }
  }

  if (!date) {
    const dm = text.match(/\b(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}|\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2})\b/);
    if (dm) date = normalizeDate(dm[1]);
  }

  if (!time) {
    const tm = text.match(/\b(\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM)?)\b/i);
    if (tm) time = cleanWhitespace(tm[1].toUpperCase());
  }

  const fields = {};
  if (latitude) {
    const conf = exifMetadata?.latitude ? 100 : ocrConfidence;
    fields.latitude = {
      value: latitude,
      confidence: conf,
      validation: combineFieldValidation(conf, validateCoordinate(latitude, 'lat'))
    };
  }
  if (longitude) {
    const conf = exifMetadata?.longitude ? 100 : ocrConfidence;
    fields.longitude = {
      value: longitude,
      confidence: conf,
      validation: combineFieldValidation(conf, validateCoordinate(longitude, 'lon'))
    };
  }
  if (date) {
    fields.geoDate = {
      value: date,
      confidence: exifMetadata?.date ? 100 : ocrConfidence,
      validation: validateNonEmptyText(date, 6, 'Capture date'),
      unmapped: true
    };
  }
  if (time) {
    fields.geoTime = {
      value: time,
      confidence: exifMetadata?.time ? 100 : ocrConfidence,
      validation: validateNonEmptyText(time, 4, 'Capture time'),
      unmapped: true
    };
  }

  return {
    categoryId,
    documentLabel,
    ocrConfidence,
    fields,
    warnings: (!latitude || !longitude)
      ? [makeValidation('uncertain', 'GPS coordinates not detected in EXIF or printed overlay. Left blank cleanly without inventing coordinates.')]
      : []
  };
}
