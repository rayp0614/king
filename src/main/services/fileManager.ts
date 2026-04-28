import { writeFileSync, unlinkSync, existsSync } from 'fs';
import { join, extname } from 'path';
import { randomUUID } from 'crypto';
import { getImagesDir } from './paths';

// ---------------------------------------------------------------------------
// File validation constants
// ---------------------------------------------------------------------------

/** Maximum download size: 50 MB. */
const MAX_DOWNLOAD_BYTES = 50 * 1024 * 1024;

/** Allowed image file extensions (lowercase, without leading dot). */
const ALLOWED_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'heic', 'heif']);

/**
 * Magic-number signatures for common image formats. We read the first 12
 * bytes and match against these to verify that the file content matches the
 * claimed extension.
 */
function detectMimeFromBuffer(buf: Buffer): string | null {
  if (buf.length < 4) return null;

  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return 'image/png';
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  // WebP: RIFF....WEBP
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  // HEIF/HEIC: ....ftyp at offset 4
  if (buf.length >= 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.subarray(8, 12).toString('ascii');
    if (brand === 'heic' || brand === 'heix' || brand === 'mif1') return 'image/heic';
    if (brand === 'heif') return 'image/heif';
  }

  return null;
}

/** Map MIME types to their canonical extensions. */
const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
};

/**
 * Sanitize a file extension against the allowlist. Returns a safe extension
 * (without dot) or falls back to 'png'.
 */
export function sanitizeExtension(ext: string): string {
  const normalized = ext.toLowerCase().replace(/^\./, '');
  return ALLOWED_EXTENSIONS.has(normalized) ? normalized : 'png';
}

// ---------------------------------------------------------------------------
// Download with streaming size limit
// ---------------------------------------------------------------------------

export async function downloadAndSaveImage(
  imageUrl: string,
  outputFormat = 'png',
): Promise<{ filename: string; localUrl: string }> {
  const response = await fetch(imageUrl);
  if (!response.ok) {
    throw new Error(`Failed to download image: ${response.statusText}`);
  }

  // Pre-check content-length header when available.
  const contentLength = parseInt(response.headers.get('content-length') ?? '0', 10);
  if (contentLength > MAX_DOWNLOAD_BYTES) {
    throw new Error(`Image too large: ${contentLength} bytes exceeds ${MAX_DOWNLOAD_BYTES} limit`);
  }

  // Stream with running byte count to catch cases where content-length is
  // absent or lies.
  const reader = response.body?.getReader();
  if (!reader) throw new Error('No response body');

  const chunks: Buffer[] = [];
  let total = 0;

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_DOWNLOAD_BYTES) {
      reader.cancel();
      throw new Error(`Image too large: exceeded ${MAX_DOWNLOAD_BYTES} byte limit during download`);
    }
    chunks.push(Buffer.from(value));
  }

  const buffer = Buffer.concat(chunks);

  // Determine and validate extension.
  const rawExt = outputFormat || extname(new URL(imageUrl).pathname).slice(1) || 'png';
  const ext = sanitizeExtension(rawExt);

  // MIME type verification — correct extension if content doesn't match.
  const detectedMime = detectMimeFromBuffer(buffer);
  const finalExt = detectedMime ? (MIME_TO_EXT[detectedMime] ?? ext) : ext;

  const filename = `${randomUUID()}.${finalExt}`;
  const filePath = join(getImagesDir(), filename);

  writeFileSync(filePath, buffer);

  const localUrl = `local-file:///${filename}`;
  return { filename, localUrl };
}

export function deleteImageFile(filename: string): boolean {
  const filePath = join(getImagesDir(), filename);
  if (existsSync(filePath)) {
    unlinkSync(filePath);
    return true;
  }
  return false;
}
