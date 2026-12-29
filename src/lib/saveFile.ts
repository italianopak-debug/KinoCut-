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
}

interface CapacitorMediaPlugin {
  saveVideo?: (options: { path: string; albumIdentifier?: string }) => Promise<unknown>;
  getAlbums?: () => Promise<{ albums?: { identifier: string; name: string }[] }>;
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
  getPlatform?: () => string;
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

  // Prefer native Capacitor Share plugin inside Android APK when a file URI exists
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

/**
 * Triggers a standard browser download and keeps the anchor alive long enough
 * for Chrome/Edge to read the blob URL cleanly.
 */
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

/**
 * Saves the exported file automatically with honest status reporting:
 * 1. Validates the exported blob is non-empty.
 * 2. On Capacitor Android APK: requests storage permission, tries Media/Gallery, Download, Documents, and Cache+Share.
 * 3. On Desktop/Mobile browser: triggers browser download (and tells mobile users clearly if iframe/WebView blocks auto-save).
 */
export async function autoSaveExportedFile(
  blob: Blob,
  url: string,
  fileName: string,
  mode: 'video' | 'audio',
  mimeType: string
): Promise<AutoSaveResult> {
  // Guard against empty/corrupt MediaRecorder outputs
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

  // 1. Native Android APK path (Capacitor Filesystem + optional Media Gallery Plugin)
  if (isNative) {
    const fsPlugin = cap?.Plugins?.Filesystem;
    if (!fsPlugin?.writeFile) {
      // Filesystem plugin missing inside APK — try Web Share immediately as fallback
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

      const base64 = await blobToBase64(blob);
      const targets: { directory: string; path: string; label: string }[] =
        mode === 'video'
          ? [
              { directory: 'EXTERNAL_STORAGE', path: `Movies/R.H.N Reels Pro/${fileName}`, label: 'Gallery / Movies / R.H.N Reels Pro' },
              { directory: 'EXTERNAL_STORAGE', path: `Download/${fileName}`, label: 'File Manager / Download' },
              { directory: 'DOCUMENTS', path: `R.H.N Reels Pro/${fileName}`, label: 'File Manager / Documents / R.H.N Reels Pro' },
              { directory: 'CACHE', path: fileName, label: 'App Cache (Tap Gallery / Share)' },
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
          const res = await fsPlugin.writeFile({
            path: target.path,
            data: base64,
            directory: target.directory,
            recursive: true,
          });
          const savedUri = res?.uri;

          // If saved only to cache, immediately prompt native Share/Save-to-Gallery sheet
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
              locationText: 'Storage permission block hui — "Gallery / Share" dabakar phone mein save karein.',
              savedUri,
            };
          }

          // Try registering with Android Gallery via @capacitor-community/media if installed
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

  // 2. Android WebView (NOT Capacitor native) or AI Studio iframe silently blocks blob downloads!
  if (isAndroidWebView()) {
    return {
      status: 'needs-manual',
      locationText:
        'Mobile WebView auto-download block karta hai — neeche "Save / Gallery" dabayein.',
    };
  }

  if (isInIframe()) {
    triggerBrowserDownload(url, fileName);
    return {
      status: 'needs-manual',
      locationText:
        'App preview window ke andar hai — Chrome ke naye tab mein khol kar ya neeche "Download File" dabakar save karein.',
    };
  }

  // 3. Regular PC / Mobile Chrome / Edge browser
  const ok = triggerBrowserDownload(url, fileName);
  if (ok) {
    // Also check if mobile browser might block non-gesture auto-download
    if (isMobileBrowser() && canShareFiles(mimeType, fileName)) {
      return {
        status: 'downloaded',
        locationText:
          mode === 'video'
            ? 'Download start ho gaya (Downloads folder check karein). Gallery mein daalne ke liye "Gallery / Share" dabayein.'
            : 'Audio download start ho gaya (Downloads folder check karein).',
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
    locationText: 'Auto-download blocked — tap Download File or Gallery / Share below.',
  };
}
