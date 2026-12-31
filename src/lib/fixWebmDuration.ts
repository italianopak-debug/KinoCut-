/**
 * Pure-JS WebM EBML Duration metadata patcher.
 *
 * Chrome / Android WebView MediaRecorder often writes WebM files with a missing
 * or truncated Segment->Info->Duration element (causing Android Gallery to show
 * "0:04" on an 8-minute video). This utility safely updates (or inserts) the
 * EBML Duration float64 inside the Info header so Gallery, VLC, WhatsApp, and
 * HTML5 <video> immediately display the exact full duration.
 */

const ID_SEGMENT = 0x18538067;
const ID_INFO = 0x1549a966;
const ID_TRACKS = 0x1654ae6b;
const ID_CLUSTER = 0x1f43b675;
const ID_TIMECODE_SCALE = 0x2ad7b1;
const ID_DURATION = 0x4489;

interface EbmlVint {
  value: number;
  length: number;
  unknown: boolean;
}

function readElementId(bytes: Uint8Array, offset: number): { id: number; length: number } | null {
  if (offset >= bytes.length) return null;
  const first = bytes[offset];
  let len = 0;
  let mask = 0x80;
  while (len < 4 && (first & mask) === 0) {
    mask >>= 1;
    len++;
  }
  const totalLen = len + 1;
  if (totalLen > 4 || offset + totalLen > bytes.length) return null;
  let id = 0;
  for (let i = 0; i < totalLen; i++) {
    id = id * 256 + bytes[offset + i];
  }
  return { id, length: totalLen };
}

function readVint(bytes: Uint8Array, offset: number): EbmlVint | null {
  if (offset >= bytes.length) return null;
  const first = bytes[offset];
  let len = 0;
  let mask = 0x80;
  while (len < 8 && (first & mask) === 0) {
    mask >>= 1;
    len++;
  }
  const totalLen = len + 1;
  if (totalLen > 8 || offset + totalLen > bytes.length) return null;

  const valueMask = mask - 1;
  let value = first & valueMask;
  let allOnes = value === valueMask;

  for (let i = 1; i < totalLen; i++) {
    const b = bytes[offset + i];
    value = value * 256 + b;
    if (b !== 0xff) allOnes = false;
  }

  return { value, length: totalLen, unknown: allOnes };
}

function readUintBE(bytes: Uint8Array, offset: number, length: number): number {
  let val = 0;
  for (let i = 0; i < length; i++) {
    val = val * 256 + bytes[offset + i];
  }
  return val;
}

function writeVintSameLength(bytes: Uint8Array, offset: number, length: number, value: number): boolean {
  const maxVal = Math.pow(2, length * 7) - 2; // reserve all-ones for unknown size
  if (value < 0 || value > maxVal) return false;

  let v = Math.floor(value);
  for (let i = length - 1; i >= 1; i--) {
    bytes[offset + i] = v & 0xff;
    v = Math.floor(v / 256);
  }
  const marker = 1 << (8 - length);
  bytes[offset] = marker | (v & (marker - 1));
  return true;
}

function isWebmHeader(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x1a &&
    bytes[1] === 0x45 &&
    bytes[2] === 0xdf &&
    bytes[3] === 0xa3
  );
}

/**
 * Patches the WebM Duration metadata tag in a Blob.
 * Only reads/rewrites the first 64 KB header so even 500 MB+ 8-minute videos
 * finish in milliseconds with minimal memory usage.
 */
export async function fixWebmDuration(blob: Blob, durationMs: number): Promise<Blob> {
  if (!blob || blob.size < 64 || !Number.isFinite(durationMs) || durationMs <= 0) {
    return blob;
  }

  try {
    const headerLen = Math.min(blob.size, 131_072);
    const headerBuf = await blob.slice(0, headerLen).arrayBuffer();
    const bytes = new Uint8Array(headerBuf);

    if (!isWebmHeader(bytes)) {
      return blob;
    }

    // 1. Skip EBML header element
    const ebmlId = readElementId(bytes, 0);
    if (!ebmlId) return blob;
    const ebmlSize = readVint(bytes, ebmlId.length);
    if (!ebmlSize || ebmlSize.unknown) return blob;

    const segOffset = ebmlId.length + ebmlSize.length + ebmlSize.value;
    if (segOffset >= bytes.length) return blob;

    // 2. Locate Segment element
    const segId = readElementId(bytes, segOffset);
    if (!segId || segId.id !== ID_SEGMENT) return blob;
    const segSizeOffset = segOffset + segId.length;
    const segSize = readVint(bytes, segSizeOffset);
    if (!segSize) return blob;

    const segDataStart = segSizeOffset + segSize.length;

    // 3. Scan top-level children of Segment to locate Info element
    let pos = segDataStart;
    const scanLimit = Math.min(bytes.length, segSize.unknown ? bytes.length : segDataStart + segSize.value);
    let infoOffset = -1;
    let infoSizeOffset = -1;
    let infoSize: EbmlVint | null = null;

    while (pos < scanLimit) {
      const elId = readElementId(bytes, pos);
      if (!elId) break;
      const elSize = readVint(bytes, pos + elId.length);
      if (!elSize) break;
      if (elId.id === ID_INFO) {
        infoOffset = pos;
        infoSizeOffset = pos + elId.length;
        infoSize = elSize;
        break;
      }
      if (elSize.unknown) break;
      const nextPos = pos + elId.length + elSize.length + elSize.value;
      if (nextPos <= pos) break;
      pos = nextPos;
    }

    if (infoOffset < 0 || !infoSize) {
      return blob;
    }

    const infoDataStart = infoSizeOffset + infoSize.length;
    const infoDataEnd = infoSize.unknown
      ? bytes.length
      : Math.min(bytes.length, infoDataStart + infoSize.value);
    if (infoDataStart >= infoDataEnd) return blob;

    // 4. Inside Info, read TimecodeScale and look for existing Duration element
    let timecodeScale = 1_000_000; // WebM default: 1ms per tick
    let durValueOffset = -1;
    let durValueLen = 0;

    let ipos = infoDataStart;
    while (ipos < infoDataEnd) {
      const subId = readElementId(bytes, ipos);
      if (!subId) break;
      // Stop if Info had unknown size and we reached Tracks or first Cluster
      if (infoSize.unknown && (subId.id === ID_TRACKS || subId.id === ID_CLUSTER)) {
        break;
      }
      const subSize = readVint(bytes, ipos + subId.length);
      if (!subSize || subSize.unknown) break;
      const valStart = ipos + subId.length + subSize.length;
      if (valStart + subSize.value > infoDataEnd) break;

      if (subId.id === ID_TIMECODE_SCALE && subSize.value > 0 && subSize.value <= 8) {
        const parsed = readUintBE(bytes, valStart, subSize.value);
        if (parsed > 0) timecodeScale = parsed;
      } else if (subId.id === ID_DURATION && (subSize.value === 4 || subSize.value === 8)) {
        durValueOffset = valStart;
        durValueLen = subSize.value;
      }

      const next = valStart + subSize.value;
      if (next <= ipos) break;
      ipos = next;
    }

    // Duration tag is stored in TimecodeScale units (nanoseconds -> ticks)
    const durationInTicks = (durationMs * 1_000_000) / timecodeScale;

    // Case A: Existing Duration tag found -> overwrite in place (zero byte shifting!)
    if (durValueOffset >= 0 && (durValueLen === 4 || durValueLen === 8)) {
      const patchedHeader = new Uint8Array(bytes);
      const dv = new DataView(patchedHeader.buffer, patchedHeader.byteOffset, patchedHeader.byteLength);
      if (durValueLen === 8) {
        dv.setFloat64(durValueOffset, durationInTicks, false);
      } else {
        dv.setFloat32(durValueOffset, durationInTicks, false);
      }
      const rest = blob.slice(headerLen);
      return new Blob([patchedHeader, rest], { type: blob.type || 'video/webm' });
    }

    // Case B requires known Info size to shift/update Info length safely
    if (infoSize.unknown || infoDataStart + infoSize.value > bytes.length) {
      return blob;
    }

    // Case B: Missing Duration tag -> insert 11-byte Duration element [0x44, 0x89, 0x88, <8-byte float64>]
    // Safe to insert when Segment size is unknown OR when we can increment its fixed size in place.
    const durationEl = new Uint8Array(11);
    durationEl[0] = 0x44;
    durationEl[1] = 0x89;
    durationEl[2] = 0x88; // VINT size = 8 bytes
    const durView = new DataView(durationEl.buffer);
    durView.setFloat64(3, durationInTicks, false);

    const newInfoLen = infoSize.value + durationEl.length;
    const headerCopy = new Uint8Array(bytes);

    if (!writeVintSameLength(headerCopy, infoSizeOffset, infoSize.length, newInfoLen)) {
      return blob;
    }
    if (!segSize.unknown) {
      const newSegLen = segSize.value + durationEl.length;
      if (!writeVintSameLength(headerCopy, segSizeOffset, segSize.length, newSegLen)) {
        return blob;
      }
    }

    const before = headerCopy.slice(0, infoDataEnd);
    const after = headerCopy.slice(infoDataEnd);
    const rest = blob.slice(headerLen);
    return new Blob([before, durationEl, after, rest], { type: blob.type || 'video/webm' });
  } catch {
    return blob;
  }
}
