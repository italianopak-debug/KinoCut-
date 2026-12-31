/**
 * Pure-JS ISO BMFF (MP4 / fragmented MP4) duration + seek-index patcher.
 *
 * Chrome / Android WebView MediaRecorder produces fragmented MP4 (fMP4) files
 * where:
 *   - moov->mvhd, tkhd, mdhd, mvex->mehd, and edts->elst often store 0 or a
 *     short initial-fragment duration (causing "0:04" on long videos).
 *   - mfra (Movie Fragment Random Access: tfra + mfro) is missing, which
 *     prevents Android Gallery, ExoPlayer, VLC, and <video> from seeking
 *     forward/backward across moof/mdat fragments.
 *
 * This utility walks top-level boxes via tiny header slices (zero full-file
 * RAM copy), patches duration fields in moov, and appends a compliant mfra
 * random-access index for fMP4 files so duration AND seeking work everywhere.
 */

const CONTAINER_BOXES = new Set(['moov', 'trak', 'edts', 'mdia', 'mvex']);
const MAX_TFRA_ENTRIES = 2000;

interface TopBox {
  type: string;
  offset: number;
  size: number;
  headerSize: number;
}

interface MoofEntry {
  trackId: number;
  time: number;
  moofOffset: number;
  trafNumber: number;
}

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

function writeType(bytes: Uint8Array, offset: number, type: string): void {
  for (let i = 0; i < 4; i++) {
    bytes[offset + i] = type.charCodeAt(i);
  }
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

  if (type === 'elst') {
    const ts = movieTimescaleRef.value || 1000;
    const entryCount = dv.getUint32(contentStart + 4, false);
    if (entryCount === 1) {
      if (version === 0 && len >= 20) {
        const mediaTime = dv.getInt32(contentStart + 12, false);
        if (mediaTime >= 0) {
          const dur = Math.min(0xfffffffe, Math.max(1, Math.round(durationSec * ts)));
          dv.setUint32(contentStart + 8, dur, false);
          return true;
        }
      }
      if (version === 1 && len >= 28) {
        const high = dv.getInt32(contentStart + 16, false);
        if (high >= 0) {
          writeUint64BE(dv, contentStart + 8, durationSec * ts);
          return true;
        }
      }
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

    if (type === 'mvhd' || type === 'tkhd' || type === 'mdhd' || type === 'mehd' || type === 'elst') {
      if (patchDurationInBox(dv, type, contentStart, contentEnd, durationSec, movieTimescaleRef)) {
        patchedCount.value++;
      }
    } else if (CONTAINER_BOXES.has(type)) {
      walkMp4Boxes(bytes, dv, contentStart, contentEnd, durationSec, movieTimescaleRef, patchedCount);
    }

    offset = contentEnd;
  }
}

/**
 * Walks top-level ISO BMFF boxes using 16-byte slices, skipping mdat payloads.
 */
async function scanTopLevelBoxes(blob: Blob): Promise<TopBox[]> {
  const boxes: TopBox[] = [];
  let offset = 0;
  const total = blob.size;

  while (offset + 8 <= total) {
    const hdrBuf = await blob.slice(offset, Math.min(total, offset + 16)).arrayBuffer();
    const hdr = new Uint8Array(hdrBuf);
    if (hdr.length < 8) break;
    const dv = new DataView(hdr.buffer, hdr.byteOffset, hdr.byteLength);

    let size = dv.getUint32(0, false);
    const type = readType(hdr, 4);
    let headerSize = 8;

    if (size === 1) {
      if (hdr.length < 16) break;
      size = readUint64BE(dv, 8);
      headerSize = 16;
    } else if (size === 0) {
      size = total - offset;
    }

    if (size < headerSize || offset + size > total) break;
    boxes.push({ type, offset, size, headerSize });
    offset += size;
  }

  return boxes;
}

/**
 * Reads track_ID and baseMediaDecodeTime from each traf inside a moof box.
 */
function parseMoofEntries(moofBytes: Uint8Array, moofOffset: number, headerSize: number): MoofEntry[] {
  const entries: MoofEntry[] = [];
  const dv = new DataView(moofBytes.buffer, moofBytes.byteOffset, moofBytes.byteLength);
  let offset = headerSize;
  let trafIndex = 0;

  while (offset + 8 <= moofBytes.length) {
    let size = dv.getUint32(offset, false);
    const type = readType(moofBytes, offset + 4);
    let hSize = 8;
    if (size === 1) {
      if (offset + 16 > moofBytes.length) break;
      size = readUint64BE(dv, offset + 8);
      hSize = 16;
    } else if (size === 0) {
      size = moofBytes.length - offset;
    }
    if (size < hSize || offset + size > moofBytes.length) break;

    if (type === 'traf') {
      trafIndex++;
      let subOffset = offset + hSize;
      const trafEnd = offset + size;
      let trackId = 0;
      let decodeTime: number | null = null;

      while (subOffset + 8 <= trafEnd) {
        let sSize = dv.getUint32(subOffset, false);
        const sType = readType(moofBytes, subOffset + 4);
        let sH = 8;
        if (sSize === 1) {
          if (subOffset + 16 > trafEnd) break;
          sSize = readUint64BE(dv, subOffset + 8);
          sH = 16;
        } else if (sSize === 0) {
          sSize = trafEnd - subOffset;
        }
        if (sSize < sH || subOffset + sSize > trafEnd) break;
        const cStart = subOffset + sH;
        const cLen = sSize - sH;

        if (sType === 'tfhd' && cLen >= 8) {
          trackId = dv.getUint32(cStart + 4, false);
        } else if (sType === 'tfdt' && cLen >= 8) {
          const ver = dv.getUint8(cStart);
          if (ver === 0) {
            decodeTime = dv.getUint32(cStart + 4, false);
          } else if (ver === 1 && cLen >= 12) {
            decodeTime = readUint64BE(dv, cStart + 4);
          }
        }
        subOffset += sSize;
      }

      if (trackId > 0 && decodeTime !== null) {
        entries.push({
          trackId,
          time: decodeTime,
          moofOffset,
          trafNumber: Math.min(255, trafIndex),
        });
      }
    }

    offset += size;
  }

  return entries;
}

function downsampleEntries(list: MoofEntry[], maxItems: number): MoofEntry[] {
  if (list.length <= maxItems) return list;
  const out: MoofEntry[] = [list[0]];
  const step = (list.length - 1) / (maxItems - 1);
  for (let i = 1; i < maxItems - 1; i++) {
    out.push(list[Math.round(i * step)]);
  }
  out.push(list[list.length - 1]);
  return out;
}

/**
 * Builds an ISO/IEC 14496-12 `mfra` box containing one `tfra` v1 per track
 * and a trailing 16-byte `mfro` box.
 */
function buildMfraBox(byTrack: Map<number, MoofEntry[]>): Uint8Array | null {
  const tfraBoxes: Uint8Array[] = [];
  let totalTfraLen = 0;

  byTrack.forEach((rawList, trackId) => {
    if (rawList.length === 0) return;
    rawList.sort((a, b) => a.time - b.time);
    const list = downsampleEntries(rawList, MAX_TFRA_ENTRIES);

    // tfra v1 with length_size = 0 (1-byte traf/trun/sample numbers):
    // 8 (hdr) + 4 (ver/flags) + 4 (track_ID) + 4 (lengths) + 4 (count) + 19 * N
    const boxSize = 24 + list.length * 19;
    const buf = new Uint8Array(boxSize);
    const dv = new DataView(buf.buffer);

    dv.setUint32(0, boxSize, false);
    writeType(buf, 4, 'tfra');
    dv.setUint8(8, 1); // version = 1 (64-bit time & moof_offset)
    // flags = 0 (bytes 9..11)
    dv.setUint32(12, trackId, false);
    dv.setUint32(16, 0, false); // traf/trun/sample length sizes = 0 (1 byte each)
    dv.setUint32(20, list.length, false);

    let p = 24;
    for (const item of list) {
      writeUint64BE(dv, p, item.time);
      writeUint64BE(dv, p + 8, item.moofOffset);
      buf[p + 16] = item.trafNumber;
      buf[p + 17] = 1; // trun_number (1-based)
      buf[p + 18] = 1; // sample_number (1-based)
      p += 19;
    }

    tfraBoxes.push(buf);
    totalTfraLen += boxSize;
  });

  if (tfraBoxes.length === 0) return null;

  const mfroSize = 16;
  const mfraSize = 8 + totalTfraLen + mfroSize;
  const mfra = new Uint8Array(mfraSize);
  const dv = new DataView(mfra.buffer);

  dv.setUint32(0, mfraSize, false);
  writeType(mfra, 4, 'mfra');

  let pos = 8;
  for (const tfra of tfraBoxes) {
    mfra.set(tfra, pos);
    pos += tfra.length;
  }

  dv.setUint32(pos, mfroSize, false);
  writeType(mfra, pos + 4, 'mfro');
  // version/flags = 0 (pos+8..pos+11)
  dv.setUint32(pos + 12, mfraSize, false);

  return mfra;
}

/**
 * Patches MP4 / fMP4 duration boxes in moov AND appends an `mfra` random-access
 * index for fragmented MP4 files so duration AND forward/backward seeking work.
 */
export async function fixMp4Duration(blob: Blob, durationMs: number): Promise<Blob> {
  if (!blob || blob.size < 64 || !Number.isFinite(durationMs) || durationMs <= 0) {
    return blob;
  }

  const durationSec = durationMs / 1000;

  try {
    const boxes = await scanTopLevelBoxes(blob);
    if (boxes.length === 0 || boxes[0].type !== 'ftyp') {
      return blob;
    }

    const moovBox = boxes.find((b) => b.type === 'moov');
    const moofBoxes = boxes.filter((b) => b.type === 'moof');
    const hasMfra = boxes.some((b) => b.type === 'mfra');

    let patchedMoov: Uint8Array | null = null;
    if (moovBox && moovBox.size > moovBox.headerSize && moovBox.size <= 8 * 1024 * 1024) {
      const moovBuf = await blob.slice(moovBox.offset, moovBox.offset + moovBox.size).arrayBuffer();
      const moovBytes = new Uint8Array(moovBuf);
      const moovDv = new DataView(moovBytes.buffer, moovBytes.byteOffset, moovBytes.byteLength);
      const movieTimescaleRef = { value: 1000 };
      const patchedCount = { value: 0 };
      walkMp4Boxes(
        moovBytes,
        moovDv,
        moovBox.headerSize,
        moovBytes.length,
        durationSec,
        movieTimescaleRef,
        patchedCount
      );
      if (patchedCount.value > 0) {
        patchedMoov = moovBytes;
      }
    }

    // Build mfra index for fragmented MP4s lacking one so seeking works across fragments
    let mfraBytes: Uint8Array | null = null;
    if (moofBoxes.length > 0 && !hasMfra) {
      const byTrack = new Map<number, MoofEntry[]>();
      for (const moof of moofBoxes) {
        if (moof.size > 4 * 1024 * 1024) continue;
        const moofBuf = await blob.slice(moof.offset, moof.offset + moof.size).arrayBuffer();
        const moofBytes = new Uint8Array(moofBuf);
        const found = parseMoofEntries(moofBytes, moof.offset, moof.headerSize);
        for (const entry of found) {
          const arr = byTrack.get(entry.trackId);
          if (arr) {
            arr.push(entry);
          } else {
            byTrack.set(entry.trackId, [entry]);
          }
        }
      }
      mfraBytes = buildMfraBox(byTrack);
    }

    if (!patchedMoov && !mfraBytes) {
      return blob;
    }

    const toBlobPart = (u8: Uint8Array): ArrayBuffer => {
      if (u8.buffer instanceof ArrayBuffer && u8.byteOffset === 0 && u8.byteLength === u8.buffer.byteLength) {
        return u8.buffer;
      }
      return u8.slice().buffer;
    };

    const parts: BlobPart[] = [];
    if (moovBox && patchedMoov) {
      if (moovBox.offset > 0) parts.push(blob.slice(0, moovBox.offset));
      parts.push(toBlobPart(patchedMoov));
      parts.push(blob.slice(moovBox.offset + moovBox.size));
    } else {
      parts.push(blob);
    }

    if (mfraBytes) {
      parts.push(toBlobPart(mfraBytes));
    }

    return new Blob(parts, { type: blob.type || 'video/mp4' });
  } catch {
    return blob;
  }
}
