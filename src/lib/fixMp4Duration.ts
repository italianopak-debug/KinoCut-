/**
 * Pure-JS ISO BMFF (MP4 / fragmented MP4) duration metadata patcher.
 *
 * Chrome / Android WebView MediaRecorder produces fragmented MP4 (fMP4) files
 * where moov->mvhd, tkhd, mdhd, and mvex->mehd often store a 0 or short
 * initial-fragment duration (causing Android Gallery to display "0:04" on a
 * full 4-minute video). This utility patches those fixed-size duration fields
 * in place inside the first 256 KB header (zero byte shifting, zero full-file
 * copy) so Android Gallery, VLC, WhatsApp, and <video> show the exact length.
 */

const CONTAINER_BOXES = new Set(['moov', 'trak', 'mdia', 'mvex']);

function readType(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(
    bytes[offset],
    bytes[offset + 1],
    bytes[offset + 2],
    bytes[offset + 3]
  );
}

function readUint64BE(dv: DataView, offset: number): number {
  const high = dv.getUint32(offset, false);
  const low = dv.getUint32(offset + 4, false);
  return high * 0x100000000 + low;
}

function writeUint64BE(dv: DataView, offset: number, value: number): void {
  const safe = Math.max(0, Math.round(value));
  const high = Math.floor(safe / 0x100000000);
  const low = safe >>> 0;
  dv.setUint32(offset, high, false);
  dv.setUint32(offset + 4, low, false);
}

function patchDurationInBox(
  dv: DataView,
  type: string,
  contentStart: number,
  contentEnd: number,
  durationSec: number,
  movieTimescaleRef: { value: number }
): boolean {
  const len = contentEnd - contentStart;
  if (len < 8) return false;
  const version = dv.getUint8(contentStart);

  if (type === 'mvhd') {
    if (version === 0 && len >= 20) {
      const ts = dv.getUint32(contentStart + 12, false) || 1000;
      movieTimescaleRef.value = ts;
      const dur = Math.min(0xfffffffe, Math.max(1, Math.round(durationSec * ts)));
      dv.setUint32(contentStart + 16, dur, false);
      return true;
    }
    if (version === 1 && len >= 32) {
      const ts = dv.getUint32(contentStart + 20, false) || 1000;
      movieTimescaleRef.value = ts;
      writeUint64BE(dv, contentStart + 24, durationSec * ts);
      return true;
    }
  }

  if (type === 'tkhd') {
    const ts = movieTimescaleRef.value || 1000;
    if (version === 0 && len >= 24) {
      const dur = Math.min(0xfffffffe, Math.max(1, Math.round(durationSec * ts)));
      dv.setUint32(contentStart + 20, dur, false);
      return true;
    }
    if (version === 1 && len >= 36) {
      writeUint64BE(dv, contentStart + 28, durationSec * ts);
      return true;
    }
  }

  if (type === 'mdhd') {
    if (version === 0 && len >= 20) {
      const ts = dv.getUint32(contentStart + 12, false) || 1000;
      const dur = Math.min(0xfffffffe, Math.max(1, Math.round(durationSec * ts)));
      dv.setUint32(contentStart + 16, dur, false);
      return true;
    }
    if (version === 1 && len >= 32) {
      const ts = dv.getUint32(contentStart + 20, false) || 1000;
      writeUint64BE(dv, contentStart + 24, durationSec * ts);
      return true;
    }
  }

  if (type === 'mehd') {
    const ts = movieTimescaleRef.value || 1000;
    if (version === 0 && len >= 8) {
      const dur = Math.min(0xfffffffe, Math.max(1, Math.round(durationSec * ts)));
      dv.setUint32(contentStart + 4, dur, false);
      return true;
    }
    if (version === 1 && len >= 12) {
      writeUint64BE(dv, contentStart + 4, durationSec * ts);
      return true;
    }
  }

  return false;
}

function walkMp4Boxes(
  bytes: Uint8Array,
  dv: DataView,
  start: number,
  end: number,
  durationSec: number,
  movieTimescaleRef: { value: number },
  patchedCount: { value: number }
): void {
  let offset = start;
  while (offset + 8 <= end) {
    let size = dv.getUint32(offset, false);
    const type = readType(bytes, offset + 4);
    let headerSize = 8;

    if (size === 1) {
      if (offset + 16 > end) break;
      size = readUint64BE(dv, offset + 8);
      headerSize = 16;
    } else if (size === 0) {
      size = end - offset;
    }

    if (size < headerSize || offset + size > end) break;
    const contentStart = offset + headerSize;
    const contentEnd = offset + size;

    if (type === 'mvhd' || type === 'tkhd' || type === 'mdhd' || type === 'mehd') {
      if (patchDurationInBox(dv, type, contentStart, contentEnd, durationSec, movieTimescaleRef)) {
        patchedCount.value++;
      }
    } else if (CONTAINER_BOXES.has(type)) {
      // Ensure mvhd is parsed before trak/mvex when walking moov so movieTimescaleRef is ready
      walkMp4Boxes(bytes, dv, contentStart, contentEnd, durationSec, movieTimescaleRef, patchedCount);
    }

    offset = contentEnd;
  }
}

function hasFtypBox(bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false;
  return readType(bytes, 4) === 'ftyp';
}

/**
 * Patches MP4 / fMP4 duration boxes inside the Blob header.
 * Reads only the first 256 KB (or full file if moov sits at the end and file <= 25 MB).
 */
export async function fixMp4Duration(blob: Blob, durationMs: number): Promise<Blob> {
  if (!blob || blob.size < 64 || !Number.isFinite(durationMs) || durationMs <= 0) {
    return blob;
  }

  const durationSec = durationMs / 1000;

  try {
    const headerLen = Math.min(blob.size, 262_144);
    const headerBuf = await blob.slice(0, headerLen).arrayBuffer();
    const bytes = new Uint8Array(headerBuf);
    if (!hasFtypBox(bytes)) {
      return blob;
    }

    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const movieTimescaleRef = { value: 1000 };
    const patchedCount = { value: 0 };

    // Locate top-level moov box in the header chunk
    let offset = 0;
    let foundMoovInHeader = false;
    let moovOffset = -1;
    let moovSize = -1;

    while (offset + 8 <= bytes.length) {
      let size = dv.getUint32(offset, false);
      const type = readType(bytes, offset + 4);
      let headerSize = 8;
      if (size === 1) {
        if (offset + 16 > bytes.length) break;
        size = readUint64BE(dv, offset + 8);
        headerSize = 16;
      } else if (size === 0) {
        size = blob.size - offset;
      }
      if (size < headerSize) break;
      if (type === 'moov') {
        moovOffset = offset;
        moovSize = size;
        if (offset + size <= bytes.length) {
          foundMoovInHeader = true;
          walkMp4Boxes(bytes, dv, offset + headerSize, offset + size, durationSec, movieTimescaleRef, patchedCount);
        }
        break;
      }
      offset += size;
    }

    if (foundMoovInHeader && patchedCount.value > 0) {
      const rest = blob.slice(headerLen);
      return new Blob([bytes, rest], { type: blob.type || 'video/mp4' });
    }

    // If moov is at the end of the file (non-faststart MP4), patch only the moov slice in place
    if (moovOffset >= 0 && moovSize > 8 && moovSize <= 4 * 1024 * 1024 && moovOffset + moovSize <= blob.size) {
      const moovBuf = await blob.slice(moovOffset, moovOffset + moovSize).arrayBuffer();
      const moovBytes = new Uint8Array(moovBuf);
      const moovDv = new DataView(moovBytes.buffer, moovBytes.byteOffset, moovBytes.byteLength);
      const hdr = moovDv.getUint32(0, false) === 1 ? 16 : 8;
      walkMp4Boxes(moovBytes, moovDv, hdr, moovBytes.length, durationSec, movieTimescaleRef, patchedCount);
      if (patchedCount.value > 0) {
        return new Blob(
          [blob.slice(0, moovOffset), moovBytes, blob.slice(moovOffset + moovSize)],
          { type: blob.type || 'video/mp4' }
        );
      }
    }

    return blob;
  } catch {
    return blob;
  }
}
