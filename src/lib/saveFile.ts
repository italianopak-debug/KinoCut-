/**
 * Reliable multi-platform export auto-saver for Capacitor Android APKs, Mobile Browsers, and PC.
 * Never reports a false "Saved" message when WebView or Scoped Storage blocks writing.
 */

export interface AutoSaveResult {
  status: 'saved-native' | 'downloaded' | 'needs-manual' | 'failed';
  locationText: string;
  detail?: string;
  savedUri?: string;
}

interface CapacitorFilesystemPlugin {
  requestPermissions?: () => Promise<unknown>;
  writeFile?: (options: {
    path: string;
    data: string;
    directory: string;
    recursive?: boolean;
  }) => Promise<{ uri?: string }>;
  appendFile?: (options: {
    path: string;
    data: string;
    directory: string;
  }) => Promise<unknown>;
  deleteFile?: (options: {
    path: string;
    directory: string;
  }) => Promise<unknown>;
}

interface CapacitorMediaPlugin {
  saveVideo?: (options: { path: string; albumIdentifier?: string }) => Promise<unknown>;
}

interface CapacitorSharePlugin {
  share?: (options: {
    title?: string;
    text?: string;
    url?: string;
    files?: string[];
    dialogTitle?: string;
  }) => Promise<unknown>;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  Plugins?: {
    Filesystem?: CapacitorFilesystemPlugin;
    Media?: CapacitorMediaPlugin;
    Share?: CapacitorSharePlugin;
  };
}

function isAndroidWebView(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /\bwv\b/i.test(ua) || (/\bAndroid\b/i.test(ua) && /Version\/\d+\.\d+/i.test(ua));
}

function isMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
}

function isInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

// 1.5 MB (exact multiple of 3 so intermediate base64 chunks never emit '=' padding)
const NATIVE_CHUNK_BYTES = 1_572_864;
// Never pass blobs larger than 10 MB as a single JSON base64 string (prevents Android OOM crash)
const MAX_SINGLE_SHOT_BYTES = 10 * 1024 * 1024;

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(reader.error || new Error('Failed to encode file.'));
    reader.readAsDataURL(blob);
  });
}

function yieldEventLoop(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

async function writeBlobChunked(
  fsPlugin: CapacitorFilesystemPlugin,
  directory: string,
  path: string,
  blob: Blob,
  onProgress?: (pct: number, text: string) => void
): Promise<string | undefined> {
  const totalBytes = blob.size;
  const totalMB = (totalBytes / (1024 * 1024)).toFixed(1);

  // Small files (< 1.5 MB) write in one shot
  if (totalBytes <= NATIVE_CHUNK_BYTES) {
    onProgress?.(0.5, `Saving file (${totalMB} MB)…`);
    const base64 = await blobToBase64(blob);
    const res = await fsPlugin.writeFile!({
      path,
      data: base64,
      directory,
      recursive: true,
    });
    onProgress?.(1, `Saved (${totalMB} MB)`);
    return res?.uri;
  }

  // Guard: if plugin lacks appendFile and file is large, abort BEFORE blowing RAM
  if (typeof fsPlugin.appendFile !== 'function') {
    if (totalBytes > MAX_SINGLE_SHOT_BYTES) {
      throw new Error('Large file needs chunked saving (appendFile unavailable).');
    }
    onProgress?.(0.3, `Saving file (${totalMB} MB)…`);
    const base64 = await blobToBase64(blob);
    const res = await fsPlugin.writeFile!({
      path,
      data: base64,
      directory,
      recursive: true,
    });
    onProgress?.(1, `Saved (${totalMB} MB)`);
    return res?.uri;
  }

  let savedUri: string | undefined;
  let offset = 0;
  let chunkIndex = 0;

  try {
    while (offset < totalBytes) {
      const end = Math.min(totalBytes, offset + NATIVE_CHUNK_BYTES);
      const slice = blob.slice(offset, end);
      const base64Chunk = await blobToBase64(slice);

      if (chunkIndex === 0) {
        const res = await fsPlugin.writeFile!({
          path,
          data: base64Chunk,
          directory,
          recursive: true,
        });
        savedUri = res?.uri;
      } else {
        await fsPlugin.appendFile({
          path,
          data: base64Chunk,
          directory,
        });
      }

      offset = end;
      chunkIndex++;

      const pct = Math.min(1, offset / totalBytes);
      const doneMB = (offset / (1024 * 1024)).toFixed(1);
      onProgress?.(pct, `Saving safely… ${Math.round(pct * 100)}% (${doneMB} / ${totalMB} MB)`);

      // Yield briefly so Android WebView can garbage-collect each 1.5 MB chunk
      // and keep the UI smooth without crashing on 100 MB - 2 GB videos
      await yieldEventLoop();
    }
    return savedUri;
  } catch (err) {
    // Clean up partial file so broken files never clutter Gallery/Downloads
    if (chunkIndex > 0 && typeof fsPlugin.deleteFile === 'function') {
      await fsPlugin.deleteFile({ path, directory }).catch(() => {});
    }
    throw err;
  }
}

export function buildExportFileName(
  projectName: string,
  mode: 'video' | 'audio',
  aspectRatio: string,
  resolution: string,
  extension: string
): string {
  const safeName =
    (projectName || 'rhn-reels-pro')
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase() || 'rhn-reels-pro';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const suffix =
    mode === 'audio' ? 'audio' : `${aspectRatio.replace(':', 'x')}-${resolution}`;
  return `${safeName}-${suffix}-${stamp}.${extension}`;
}

export function canShareFiles(mimeType: string, fileName: string): boolean {
  if (typeof navigator === 'undefined' || !navigator.share || !navigator.canShare) {
    return false;
  }
  try {
    const testFile = new File([new Uint8Array(1)], fileName, { type: mimeType });
    return navigator.canShare({ files: [testFile] });
  } catch {
    return false;
  }
}

export async function shareExportedFile(
  blob: Blob,
  fileName: string,
  mimeType: string,
  nativeUri?: string
): Promise<boolean> {
  const win = window as unknown as { Capacitor?: CapacitorGlobal };
  const cap = win.Capacitor;

  if (nativeUri && cap?.isNativePlatform?.() && cap.Plugins?.Share?.share) {
    try {
      await cap.Plugins.Share.share({
        title: 'R.H.N Reels Pro',
        url: nativeUri,
        files: [nativeUri],
        dialogTitle: 'Save to Gallery or Share',
      });
      return true;
    } catch {
      // fall through to Web Share
    }
  }

  if (!navigator.share) return false;
  try {
    const file = new File([blob], fileName, { type: mimeType });
    if (navigator.canShare && !navigator.canShare({ files: [file] })) {
      return false;
    }
    await navigator.share({
      title: 'R.H.N Reels Pro Export',
      files: [file],
    });
    return true;
  } catch {
    return false;
  }
}

export function triggerBrowserDownload(url: string, fileName: string): boolean {
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.rel = 'noopener';
    a.target = '_self';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      a.remove();
    }, 30000);
    return true;
  } catch {
    return false;
  }
}

export async function autoSaveExportedFile(
  blob: Blob,
  url: string,
  fileName: string,
  mode: 'video' | 'audio',
  mimeType: string,
  onProgress?: (pct: number, text: string) => void
): Promise<AutoSaveResult> {
  if (!blob || blob.size < 100) {
    return {
      status: 'failed',
      locationText: 'Export file is empty (0 KB). Try 1080p/720p or WebM format.',
    };
  }

  const win = window as unknown as { Capacitor?: CapacitorGlobal };
  const cap = win.Capacitor;
  const isNative = Boolean(
    cap?.isNativePlatform?.() || window.location.protocol === 'capacitor:'
  );

  if (isNative) {
    const fsPlugin = cap?.Plugins?.Filesystem;
    if (!fsPlugin?.writeFile) {
      return {
        status: 'needs-manual',
        locationText:
          'APK mein direct storage plugin (@capacitor/filesystem) nahi laga — neeche "Save to Gallery / Share" dabayein.',
      };
    }

    try {
      if (fsPlugin.requestPermissions) {
        await fsPlugin.requestPermissions().catch(() => {});
      }

      const targets: { directory: string; path: string; label: string }[] =
        mode === 'video'
          ? [
              { directory: 'EXTERNAL_STORAGE', path: `Movies/R.H.N Reels Pro/${fileName}`, label: 'Gallery / Movies / R.H.N Reels Pro' },
              { directory: 'EXTERNAL_STORAGE', path: `Download/${fileName}`, label: 'File Manager / Download' },
              { directory: 'DOCUMENTS', path: `R.H.N Reels Pro/${fileName}`, label: 'File Manager / Documents / R.H.N Reels Pro' },
              { directory: 'CACHE', path: fileName, label: 'App Cache (Tap Save to Gallery / Share)' },
            ]
          : [
              { directory: 'EXTERNAL_STORAGE', path: `Music/R.H.N Reels Pro/${fileName}`, label: 'File Manager / Music / R.H.N Reels Pro' },
              { directory: 'EXTERNAL_STORAGE', path: `Download/${fileName}`, label: 'File Manager / Download' },
              { directory: 'DOCUMENTS', path: `R.H.N Reels Pro/${fileName}`, label: 'File Manager / Documents / R.H.N Reels Pro' },
              { directory: 'CACHE', path: fileName, label: 'App Cache (Tap Share to Save)' },
            ];

      let lastErr = '';
      for (const target of targets) {
        try {
          const savedUri = await writeBlobChunked(
            fsPlugin,
            target.directory,
            target.path,
            blob,
            onProgress
          );

          if (target.directory === 'CACHE') {
            if (savedUri && cap?.Plugins?.Share?.share) {
              await cap.Plugins.Share.share({
                title: 'R.H.N Reels Pro',
                url: savedUri,
                files: [savedUri],
                dialogTitle: 'Save video to Gallery',
              }).catch(() => {});
            }
            return {
              status: 'needs-manual',
              locationText: 'Storage permission block hui — "Save to Gallery / Share" dabakar phone mein save karein.',
              savedUri,
            };
          }

          if (mode === 'video' && savedUri && cap?.Plugins?.Media?.saveVideo) {
            await cap.Plugins.Media.saveVideo({ path: savedUri }).catch(() => {});
          }

          return {
            status: 'saved-native',
            locationText: `Saved to: ${target.label}`,
            savedUri,
          };
        } catch (err) {
          lastErr = err instanceof Error ? err.message : String(err);
        }
      }

      return {
        status: 'failed',
        locationText: 'Phone storage mein save nahi ho saka.',
        detail: lastErr || 'Permission denied',
      };
    } catch (err) {
      return {
        status: 'failed',
        locationText: 'File size zyada hone ya permission ki wajah se auto-save ruk gaya.',
        detail: err instanceof Error ? err.message : String(err),
      };
    }
  }

  if (isAndroidWebView()) {
    return {
      status: 'needs-manual',
      locationText:
        'Mobile WebView auto-download block karta hai — neeche "Save to Gallery / Share" dabayein.',
    };
  }

  if (isInIframe()) {
    triggerBrowserDownload(url, fileName);
    return {
      status: 'needs-manual',
      locationText:
        'App preview window ke andar hai — neeche "Save to Gallery / Share" ya "Download copy" dabayein.',
    };
  }

  const ok = triggerBrowserDownload(url, fileName);
  if (ok) {
    if (isMobileBrowser() && canShareFiles(mimeType, fileName)) {
      return {
        status: 'downloaded',
        locationText:
          mode === 'video'
            ? 'Download start ho gaya (Downloads check karein). Gallery mein daalne ke liye "Save to Gallery / Share" dabayein.'
            : 'Audio download start ho gaya (Downloads check karein).',
      };
    }
    return {
      status: 'downloaded',
      locationText:
        mode === 'video'
          ? 'Download started — check your Downloads folder'
          : 'Audio download started — check your Downloads folder',
    };
  }

  return {
    status: 'needs-manual',
    locationText: 'Auto-download blocked — tap Save to Gallery / Share below.',
  };
}
