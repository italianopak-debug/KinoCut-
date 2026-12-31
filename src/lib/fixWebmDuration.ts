/**
 * Pure-JS WebM EBML Duration + SeekHead + Cues index builder.
 *
 * Chrome / Android WebView MediaRecorder writes WebM files with:
 *   - unknown Segment size
 *   - missing Info -> Duration (causing "0:04" on long videos)
 *   - missing SeekHead & Cues index (preventing forward/backward seeking!)
 *
 * This utility safely patches Info -> Duration, scans every Cluster (streaming
 * in chunks, zero full-file RAM copy), appends a WebM Cues index, prepends a
 * deterministic SeekHead pointing to Info/Tracks/Cues, and sets the exact
 * Segment size so Android Gallery, Google Photos, VLC, WhatsApp, and HTML5
 * <video> show the exact duration AND support instant forward/backward seeking.
 */

const ID_SEGMENT = 0x18538067;
const ID_SEEK_HEAD = 0x114d9b74;
const ID_INFO = 0x1549a966;
const ID_TRACKS = 0x1654ae6b;
const ID_CLUSTER = 0x1f43b675;
const ID_CUES = 0x1c53bb6b;
const ID_VOID = 0xec;

const ID_TIMECODE_SCALE = 0x2ad7b1;
const ID_DURATION = 0x4489;
const ID_TIMECODE = 0xe7;

const ID_TRACK_ENTRY = 0xae;
const ID_TRACK_NUMBER = 0xd7;
const ID_TRACK_TYPE = 0x83;

const MAX_CUE_POINTS = 1500;
const HEADER_SCAN_LIMIT = 262_144; // 256 KB
const CHUNK_SCAN_SIZE = 2 * 1024 * 1024; // 2 MB streaming window for unknown-size clusters

interface EbmlVint {
  value: number;
  length: number;
  unknown: boolean;
}

interface ClusterCue {
  timecode: number;
  origOffset: number;
}

interface TopElement {
  id: number;
  offset: number;
  sizeOffset: number;
  size: EbmlVint;
  dataStart: number;
  end: number;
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

function encodeUintBEMin(value: number): Uint8Array {
  const safe = Math.max(0, Math.floor(value));
  if (safe === 0) return new Uint8Array([0]);
  const tmp: number[] = [];
  let v = safe;
  while (v > 0) {
    tmp.push(v & 0xff);
    v = Math.floor(v / 256);
  }
  tmp.reverse();
  return new Uint8Array(tmp);
}

function encodeUintBEFixed(value: number, length: number): Uint8Array {
  const out = new Uint8Array(length);
  let v = Math.max(0, Math.floor(value));
  for (let i = length - 1; i >= 0; i--) {
    out[i] = v & 0xff;
    v = Math.floor(v / 256);
  }
  return out;
}

function encodeVint(value: number): Uint8Array {
  const safe = Math.max(0, Math.floor(value));
  for (let len = 1; len <= 8; len++) {
    const maxVal = Math.pow(2, len * 7) - 2; // reserve all-ones for unknown
    if (safe <= maxVal) {
      const out = new Uint8Array(len);
      let v = safe;
      for (let i = len - 1; i >= 1; i--) {
        out[i] = v & 0xff;
        v = Math.floor(v / 256);
      }
      const marker = 1 << (8 - len);
      out[0] = marker | (v & (marker - 1));
      return out;
    }
  }
  throw new Error('EBML VINT overflow');
}

function encodeVintFixed8(value: number): Uint8Array {
  const out = new Uint8Array(8);
  let v = Math.max(0, Math.floor(value));
  for (let i = 7; i >= 1; i--) {
    out[i] = v & 0xff;
    v = Math.floor(v / 256);
  }
  out[0] = 0x01; // 8-byte VINT marker
  return out;
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

function makeElement(idBytes: number[], payload: Uint8Array): Uint8Array {
  const idArr = new Uint8Array(idBytes);
  const sizeArr = encodeVint(payload.length);
  return concatBytes([idArr, sizeArr, payload]);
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

function parseVideoTrackNumber(tracksPayload: Uint8Array): number {
  let pos = 0;
  let firstTrack = 1;
  let sawAny = false;

  while (pos < tracksPayload.length) {
    const id = readElementId(tracksPayload, pos);
    if (!id) break;
    const size = readVint(tracksPayload, pos + id.length);
    if (!size || size.unknown) break;
    const dataStart = pos + id.length + size.length;
    const end = dataStart + size.value;
    if (end > tracksPayload.length) break;

    if (id.id === ID_TRACK_ENTRY) {
      let tpos = dataStart;
      let trackNum = -1;
      let trackType = -1;
      while (tpos < end) {
        const subId = readElementId(tracksPayload, tpos);
        if (!subId) break;
        const subSize = readVint(tracksPayload, tpos + subId.length);
        if (!subSize || subSize.unknown) break;
        const valStart = tpos + subId.length + subSize.length;
        const valEnd = valStart + subSize.value;
        if (valEnd > end) break;
        if (subId.id === ID_TRACK_NUMBER && subSize.value > 0 && subSize.value <= 8) {
          trackNum = readUintBE(tracksPayload, valStart, subSize.value);
        } else if (subId.id === ID_TRACK_TYPE && subSize.value === 1) {
          trackType = tracksPayload[valStart];
        }
        tpos = valEnd;
      }
      if (trackNum > 0) {
        if (!sawAny) {
          firstTrack = trackNum;
          sawAny = true;
        }
        if (trackType === 1) return trackNum; // Video track!
      }
    }

    pos = end;
  }

  return firstTrack;
}

/**
 * Extracts TimecodeScale and builds a clean, known-size Info element containing
 * the exact float64 Duration element.
 */
function buildPatchedInfo(
  infoPayload: Uint8Array,
  durationMs: number
): { infoElement: Uint8Array; timecodeScale: number } {
  let timecodeScale = 1_000_000;
  let pos = 0;
  const keptChildren: Uint8Array[] = [];

  while (pos < infoPayload.length) {
    const subId = readElementId(infoPayload, pos);
    if (!subId) break;
    const subSize = readVint(infoPayload, pos + subId.length);
    if (!subSize || subSize.unknown) break;
    const valStart = pos + subId.length + subSize.length;
    const valEnd = valStart + subSize.value;
    if (valEnd > infoPayload.length) break;

    if (subId.id === ID_TIMECODE_SCALE && subSize.value > 0 && subSize.value <= 8) {
      const parsed = readUintBE(infoPayload, valStart, subSize.value);
      if (parsed > 0) timecodeScale = parsed;
      keptChildren.push(infoPayload.subarray(pos, valEnd));
    } else if (subId.id === ID_DURATION) {
      // Drop existing Duration; we append a fresh exact float64 Duration below.
    } else {
      keptChildren.push(infoPayload.subarray(pos, valEnd));
    }

    pos = valEnd;
  }

  const durationInTicks = (durationMs * 1_000_000) / timecodeScale;
  const durationEl = new Uint8Array(11);
  durationEl[0] = 0x44;
  durationEl[1] = 0x89;
  durationEl[2] = 0x88; // 8-byte float64
  new DataView(durationEl.buffer).setFloat64(3, durationInTicks, false);
  keptChildren.push(durationEl);

  const body = concatBytes(keptChildren);
  return {
    infoElement: makeElement([0x15, 0x49, 0xa9, 0x66], body),
    timecodeScale,
  };
}

/**
 * Encodes a fixed-size SeekHead pointing to Info, Tracks (optional), and Cues.
 * Uses fixed 8-byte SeekPosition values so SeekHead size never depends on positions.
 */
function buildSeekHead(entries: Array<{ idBytes: [number, number, number, number]; relPos: number }>): Uint8Array {
  const seekEls = entries.map((entry) => {
    const seekId = concatBytes([
      new Uint8Array([0x53, 0xab, 0x84]),
      new Uint8Array(entry.idBytes),
    ]);
    const seekPos = concatBytes([
      new Uint8Array([0x53, 0xac, 0x88]),
      encodeUintBEFixed(entry.relPos, 8),
    ]);
    return makeElement([0x4d, 0xbb], concatBytes([seekId, seekPos]));
  });
  return makeElement([0x11, 0x4d, 0x9b, 0x74], concatBytes(seekEls));
}

function getSeekHeadSize(entryCount: number): number {
  // Each Seek entry: [4D BB] [1B size=18] [53 AB 84 + 4B = 7B] [53 AC 88 + 8B = 11B] => 21B
  // SeekHead header: [11 4D 9B 74] [1B size (<= 127)] => 5B
  return 5 + entryCount * 21;
}

function parseClusterTimecode(bytes: Uint8Array, afterClusterSizeOffset: number): number | null {
  if (afterClusterSizeOffset >= bytes.length) return null;
  if (bytes[afterClusterSizeOffset] !== ID_TIMECODE) return null;
  const tcSize = readVint(bytes, afterClusterSizeOffset + 1);
  if (!tcSize || tcSize.unknown || tcSize.value > 8) return null;
  const valStart = afterClusterSizeOffset + 1 + tcSize.length;
  if (valStart + tcSize.value > bytes.length) return null;
  return tcSize.value === 0 ? 0 : readUintBE(bytes, valStart, tcSize.value);
}

/**
 * Scans WebM Clusters in streaming slices to collect (timecode, origOffset) pairs.
 * - Known-size clusters jump directly by header size (reads only ~32B per cluster!).
 * - Unknown-size clusters scan forward in 2 MB chunks validating Cluster + Timecode.
 */
async function scanClusters(
  blob: Blob,
  firstClusterOffset: number,
  expectedDurationTicks: number
): Promise<ClusterCue[]> {
  const cues: ClusterCue[] = [];
  const totalSize = blob.size;
  let pos = firstClusterOffset;
  let prevTc = -1;
  let fallbackToLinearScan = false;

  // Fast path: jump cluster-to-cluster using known VINT sizes
  while (pos + 8 < totalSize && !fallbackToLinearScan) {
    const sliceEnd = Math.min(totalSize, pos + 32);
    const buf = await blob.slice(pos, sliceEnd).arrayBuffer();
    const head = new Uint8Array(buf);

    if (
      head.length < 6 ||
      head[0] !== 0x1f ||
      head[1] !== 0x43 ||
      head[2] !== 0xb6 ||
      head[3] !== 0x75
    ) {
      // Hit a non-cluster (e.g., existing Cues at end) or need linear scan
      if (head.length >= 4 && head[0] === 0x1c && head[1] === 0x53 && head[2] === 0xbb && head[3] === 0x6b) {
        break;
      }
      fallbackToLinearScan = true;
      break;
    }

    const sizeVint = readVint(head, 4);
    if (!sizeVint) break;

    if (sizeVint.unknown) {
      // Chromium streaming WebM wrote unknown-size Cluster -> switch to linear chunk scan
      fallbackToLinearScan = true;
      break;
    }

    const headerLen = 4 + sizeVint.length;
    const tc = parseClusterTimecode(head, headerLen);
    if (tc !== null) {
      cues.push({ timecode: tc, origOffset: pos });
      prevTc = tc;
    }

    const nextPos = pos + headerLen + sizeVint.value;
    if (nextPos <= pos) break;
    pos = nextPos;
  }

  // Fallback path: streaming 2 MB chunk scan for unknown-size clusters
  if (fallbackToLinearScan) {
    const maxReasonableTc = Math.max(expectedDurationTicks * 1.5 + 30_000, 3_600_000 * 10);
    let scanOffset = pos;
    const overlap = 24;

    while (scanOffset < totalSize) {
      const end = Math.min(totalSize, scanOffset + CHUNK_SCAN_SIZE);
      const buf = await blob.slice(scanOffset, end).arrayBuffer();
      const bytes = new Uint8Array(buf);
      const limit = end < totalSize ? Math.max(0, bytes.length - overlap) : bytes.length;

      for (let i = 0; i < limit - 6; i++) {
        if (
          bytes[i] === 0x1f &&
          bytes[i + 1] === 0x43 &&
          bytes[i + 2] === 0xb6 &&
          bytes[i + 3] === 0x75
        ) {
          const sizeVint = readVint(bytes, i + 4);
          if (!sizeVint) continue;
          const afterSize = i + 4 + sizeVint.length;
          const tc = parseClusterTimecode(bytes, afterSize);
          if (tc === null) continue;
          if (tc < prevTc || tc > maxReasonableTc) continue;

          // Extra guard for known-size false positives: must not jump past EOF
          if (!sizeVint.unknown) {
            const absEnd = scanOffset + afterSize + sizeVint.value;
            if (absEnd > totalSize) continue;
          }

          cues.push({ timecode: tc, origOffset: scanOffset + i });
          prevTc = tc;
          i = afterSize; // advance past header
        }
      }

      if (end >= totalSize) break;
      scanOffset = end - overlap;
    }
  }

  return cues;
}

function downsampleCues(cues: ClusterCue[], maxPoints: number): ClusterCue[] {
  if (cues.length <= maxPoints) return cues;
  const out: ClusterCue[] = [cues[0]];
  const step = (cues.length - 1) / (maxPoints - 1);
  for (let i = 1; i < maxPoints - 1; i++) {
    out.push(cues[Math.round(i * step)]);
  }
  out.push(cues[cues.length - 1]);
  return out;
}

function buildCuesElement(
  cues: ClusterCue[],
  videoTrackNum: number,
  firstClusterOffset: number,
  clustersRelPos: number
): Uint8Array {
  const cuePoints: Uint8Array[] = [];
  const trackNumBytes = encodeUintBEMin(videoTrackNum);

  for (const cue of cues) {
    const relPos = clustersRelPos + (cue.origOffset - firstClusterOffset);
    const cueTime = makeElement([0xb3], encodeUintBEMin(cue.timecode));
    const cueTrack = makeElement([0xf7], trackNumBytes);
    const cueClusterPos = makeElement([0xf1], encodeUintBEMin(relPos));
    const cueTrackPositions = makeElement([0xb7], concatBytes([cueTrack, cueClusterPos]));
    cuePoints.push(makeElement([0xbb], concatBytes([cueTime, cueTrackPositions])));
  }

  return makeElement([0x1c, 0x53, 0xbb, 0x6b], concatBytes(cuePoints));
}

function hasUsableDuration(infoPayload: Uint8Array): boolean {
  let pos = 0;
  while (pos < infoPayload.length) {
    const subId = readElementId(infoPayload, pos);
    if (!subId) break;
    const subSize = readVint(infoPayload, pos + subId.length);
    if (!subSize || subSize.unknown) break;
    const valStart = pos + subId.length + subSize.length;
    const valEnd = valStart + subSize.value;
    if (valEnd > infoPayload.length) break;
    if (subId.id === ID_DURATION && (subSize.value === 4 || subSize.value === 8)) {
      const dv = new DataView(infoPayload.buffer, infoPayload.byteOffset + valStart, subSize.value);
      const val = subSize.value === 8 ? dv.getFloat64(0, false) : dv.getFloat32(0, false);
      if (Number.isFinite(val) && val > 0) return true;
    }
    pos = valEnd;
  }
  return false;
}

/**
 * Patches WebM Duration AND adds a SeekHead + Cues index so exported videos
 * display their exact full duration AND seek smoothly forward/backward.
 * Uses streaming slices so even very large videos process quickly with low RAM.
 */
export async function fixWebmDuration(blob: Blob, durationMs: number): Promise<Blob> {
  if (!blob || blob.size < 64 || !Number.isFinite(durationMs) || durationMs <= 0) {
    return blob;
  }

  try {
    const headerLen = Math.min(blob.size, HEADER_SCAN_LIMIT);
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

    const ebmlEnd = ebmlId.length + ebmlSize.length + ebmlSize.value;
    if (ebmlEnd >= bytes.length) return blob;
    const ebmlHeaderBytes = bytes.subarray(0, ebmlEnd);

    // 2. Locate Segment element
    const segId = readElementId(bytes, ebmlEnd);
    if (!segId || segId.id !== ID_SEGMENT) return blob;
    const segSizeOffset = ebmlEnd + segId.length;
    const segSize = readVint(bytes, segSizeOffset);
    if (!segSize) return blob;
    const segDataStart = segSizeOffset + segSize.length;

    // 3. Parse top-level Segment children until the first Cluster
    let pos = segDataStart;
    const scanLimit = Math.min(bytes.length, segSize.unknown ? bytes.length : segDataStart + segSize.value);

    let infoEl: TopElement | null = null;
    let tracksEl: TopElement | null = null;
    let hasPreClusterCues = false;
    let firstClusterOffset = -1;
    const otherPreCluster: Uint8Array[] = [];
    let tracksOffsetInOther = -1;
    let runningOtherLen = 0;

    while (pos < scanLimit) {
      const elId = readElementId(bytes, pos);
      if (!elId) break;
      const elSize = readVint(bytes, pos + elId.length);
      if (!elSize) break;
      const dataStart = pos + elId.length + elSize.length;

      if (elId.id === ID_CLUSTER) {
        firstClusterOffset = pos;
        break;
      }

      if (elSize.unknown) break;
      const end = dataStart + elSize.value;
      if (end > scanLimit || end <= pos) break;

      const el: TopElement = {
        id: elId.id,
        offset: pos,
        sizeOffset: pos + elId.length,
        size: elSize,
        dataStart,
        end,
      };

      if (elId.id === ID_INFO && !infoEl) {
        infoEl = el;
      } else if (elId.id === ID_TRACKS && !tracksEl) {
        tracksEl = el;
        tracksOffsetInOther = runningOtherLen;
        const slice = bytes.subarray(pos, end);
        otherPreCluster.push(slice);
        runningOtherLen += slice.length;
      } else if (elId.id === ID_CUES) {
        if (elSize.value > 0) hasPreClusterCues = true;
      } else if (elId.id === ID_SEEK_HEAD || elId.id === ID_VOID) {
        // Replaced cleanly by our freshly generated SeekHead
      } else {
        const slice = bytes.subarray(pos, end);
        otherPreCluster.push(slice);
        runningOtherLen += slice.length;
      }

      pos = end;
    }

    if (!infoEl || firstClusterOffset < 0) {
      return blob;
    }

    const infoPayload = bytes.subarray(infoEl.dataStart, infoEl.end);
    const tracksPayload = tracksEl ? bytes.subarray(tracksEl.dataStart, tracksEl.end) : new Uint8Array(0);
    const videoTrackNum = tracksEl ? parseVideoTrackNumber(tracksPayload) : 1;

    // 4. Patch Duration (estimate first to know expected tick range)
    const { infoElement: initialPatchedInfo, timecodeScale } = buildPatchedInfo(infoPayload, durationMs);
    const expectedDurationTicks = (durationMs * 1_000_000) / timecodeScale;

    // 5. If file already had a non-empty Cues element and valid Duration, leave untouched
    if (hasPreClusterCues && hasUsableDuration(infoPayload)) {
      return blob;
    }

    // 6. Scan Clusters across the file (fast jumps for known sizes, chunked scan for unknown)
    const rawCues = await scanClusters(blob, firstClusterOffset, expectedDurationTicks);
    const lastClusterMs =
      rawCues.length > 0 ? (rawCues[rawCues.length - 1].timecode * timecodeScale) / 1_000_000 : 0;
    const finalDurationMs =
      lastClusterMs > durationMs && lastClusterMs < durationMs * 1.3 ? lastClusterMs : durationMs;

    const { infoElement: patchedInfo } =
      finalDurationMs !== durationMs
        ? buildPatchedInfo(infoPayload, finalDurationMs)
        : { infoElement: initialPatchedInfo };

    // Fallback: if no clusters could be scanned, still rebuild Duration + exact Segment size
    const sampledCues = rawCues.length > 0 ? downsampleCues(rawCues, MAX_CUE_POINTS) : [];
    const hasCuesToWrite = sampledCues.length > 0;

    const entryCount = 1 + (tracksEl ? 1 : 0) + (hasCuesToWrite ? 1 : 0);
    const seekHeadSize = getSeekHeadSize(entryCount);

    const otherBytes = concatBytes(otherPreCluster);
    const infoRelPos = seekHeadSize;
    const tracksRelPos = seekHeadSize + patchedInfo.length + tracksOffsetInOther;
    const clustersRelPos = seekHeadSize + patchedInfo.length + otherBytes.length;

    const clusterDataSlice = blob.slice(firstClusterOffset);
    const cuesElement = hasCuesToWrite
      ? buildCuesElement(sampledCues, videoTrackNum, firstClusterOffset, clustersRelPos)
      : new Uint8Array(0);
    const cuesRelPos = clustersRelPos + clusterDataSlice.size;

    const seekEntries: Array<{ idBytes: [number, number, number, number]; relPos: number }> = [
      { idBytes: [0x15, 0x49, 0xa9, 0x66], relPos: infoRelPos },
    ];
    if (tracksEl && tracksOffsetInOther >= 0) {
      seekEntries.push({ idBytes: [0x16, 0x54, 0xae, 0x6b], relPos: tracksRelPos });
    }
    if (hasCuesToWrite) {
      seekEntries.push({ idBytes: [0x1c, 0x53, 0xbb, 0x6b], relPos: cuesRelPos });
    }

    const seekHead = buildSeekHead(seekEntries);
    const totalSegDataSize = cuesRelPos + cuesElement.length;
    const segHeader = concatBytes([
      new Uint8Array([0x18, 0x53, 0x80, 0x67]),
      encodeVintFixed8(totalSegDataSize),
    ]);

    const toBlobPart = (u8: Uint8Array): ArrayBuffer => {
      if (u8.buffer instanceof ArrayBuffer && u8.byteOffset === 0 && u8.byteLength === u8.buffer.byteLength) {
        return u8.buffer;
      }
      return u8.slice().buffer;
    };

    const parts: BlobPart[] = [
      toBlobPart(ebmlHeaderBytes),
      toBlobPart(segHeader),
      toBlobPart(seekHead),
      toBlobPart(patchedInfo),
      toBlobPart(otherBytes),
      clusterDataSlice,
    ];
    if (cuesElement.length > 0) {
      parts.push(toBlobPart(cuesElement));
    }

    return new Blob(parts, { type: blob.type || 'video/webm' });
  } catch {
    return blob;
  }
}
