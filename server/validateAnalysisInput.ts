import { Buffer } from 'node:buffer';

/** Basic signature checks only; these do not establish file integrity or safety. */
function matchesSignature(raw: string, mime: string): boolean {
  // Only decode a short prefix; the complete payload is already size bounded.
  const bytes = Buffer.from(raw.slice(0, 32), 'base64');
  switch (mime) {
    case 'application/pdf': return /^%PDF-(?:1\.[0-7]|2\.0)/.test(bytes.toString('latin1'));
    case 'image/png': return bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
    case 'image/jpeg': return bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    case 'image/webp': return bytes.length >= 16 && bytes.toString('latin1', 0, 4) === 'RIFF' &&
      bytes.toString('latin1', 8, 12) === 'WEBP' && ['VP8 ', 'VP8L', 'VP8X'].includes(bytes.toString('latin1', 12, 16));
    default: return false;
  }
}

/** Validate document payloads before either local analysis or provider calls. */
export function validateAnalysisInput(body: unknown): string | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'Ungültige Dokumentdaten.';
  const input = body as Record<string, unknown>;
  if (input.documentText !== undefined &&
      (typeof input.documentText !== 'string' || input.documentText.length > 200000)) {
    return 'Dokumenttext muss Text mit höchstens 200.000 Zeichen sein.';
  }
  for (const field of ['documentName', 'documentType', 'companyType', 'viennaDistrict']) {
    if (input[field] !== undefined && (typeof input[field] !== 'string' || (input[field] as string).length > 500)) {
      return 'Ungültige Angaben zum Dokument.';
    }
  }
  let hasFile = false;
  if (input.fileData !== undefined && input.fileData !== null) {
    if (typeof input.fileData !== 'object' || Array.isArray(input.fileData)) return 'Ungültige Datei.';
    const file = input.fileData as Record<string, unknown>;
    if (typeof file.base64 !== 'string' || !file.base64 || file.base64.length > 16 * 1024 * 1024) {
      return 'Die Datei ist leer oder zu groß.';
    }
    const mime = file.mimeType ?? 'application/pdf';
    if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(mime as string)) return 'Nicht unterstütztes Dateiformat.';
    let raw = file.base64;
    if (raw.startsWith('data:')) {
      const envelope = /^data:([^;,]+);base64,/.exec(raw);
      if (!envelope || envelope[1] !== mime) return 'Dateiformat und Dateiangaben stimmen nicht überein.';
      raw = raw.slice(envelope[0].length);
    }
    if (!raw || raw.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(raw)) return 'Ungültige Dateikodierung.';
    // Node's decoder tolerates nonzero padding bits; require canonical encoding.
    const tail = raw.slice(-4);
    if (Buffer.from(tail, 'base64').toString('base64') !== tail) return 'Ungültige Dateikodierung.';
    if (!matchesSignature(raw, mime as string)) return 'Dateiformat und Dateiinhalt stimmen nicht überein.';
    hasFile = true;
  }
  if (!(typeof input.documentText === 'string' && input.documentText.trim()) && !hasFile) {
    return 'Bitte geben Sie Text ein oder wählen Sie ein Dokument.';
  }
  return null;
}
