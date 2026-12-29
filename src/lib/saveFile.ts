/**
 * Reliable multi-platform export auto-saver for Browser, PWA, and Capacitor Android APKs.
 * Automatically triggers saving the moment rendering completes (no extra Save button required).
 */

export interface AutoSaveResult {
  status: 'saved-native' | 'downloaded' | 'needs-manual';
  locationText: string;
}

interface CapacitorFilesystemPlugin {
  writeFile?: (options: {
    path: string;
    data: string;
    directory: string;
    recursive?: boolean;
  }) => Promise<{ uri?: string }>;
}

interface CapacitorMediaPlugin {
  saveVideo?: (options: { path: string; albumIdentifier?: string }) => Promise<unknown>;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  Plugins?: {
    Filesystem?: CapacitorFilesystemPlugin;
    Media?: CapacitorMediaPlugin;
  };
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
  mimeType: string
): Promise<boolean> {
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
 * Triggers automatic browser download without removing the anchor synchronously
 * (prevents mobile Chrome / Edge from silently canceling the download).
 */
export function triggerBrowserDownload(url: string, fileName: string): boolean {
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    // Delay DOM removal so mobile/WebView browsers finish reading the blob URL
    window.setTimeout(() => {
      a.remove();
    }, 2000);
    return true;
  } catch {
    return false;
  }
}

/**
 * Automatically saves an exported video or audio file immediately upon completion.
 * 1. On Capacitor Android APK (if Filesystem plugin is installed), writes directly to device Movies/Downloads/Documents.
 * 2. On PC & Mobile browsers / PWAs, triggers an immediate auto-download straight into Downloads.
 */
export async function autoSaveExportedFile(
  blob: Blob,
  url: string,
  fileName: string,
  mode: 'video' | 'audio'
): Promise<AutoSaveResult> {
  const win = window as unknown as { Capacitor?: CapacitorGlobal };
  const cap = win.Capacitor;

  // 1. Native Android APK path (Capacitor Filesystem + optional Media Gallery scanner)
  if (cap?.isNativePlatform?.() && cap.Plugins?.Filesystem?.writeFile) {
    try {
      const base64 = await blobToBase64(blob);
      const folder = mode === 'video' ? 'Movies/R.H.N Reels Pro' : 'Music/R.H.N Reels Pro';
      const relPath = `${folder}/${fileName}`;
      const res = await cap.Plugins.Filesystem.writeFile({
        path: relPath,
        data: base64,
        directory: 'EXTERNAL_STORAGE',
        recursive: true,
      }).catch(async () => {
        return cap.Plugins!.Filesystem!.writeFile!({
          path: `R.H.N Reels Pro/${fileName}`,
          data: base64,
          directory: 'DOCUMENTS',
          recursive: true,
        });
      });

      if (mode === 'video' && res?.uri && cap.Plugins?.Media?.saveVideo) {
        await cap.Plugins.Media.saveVideo({ path: res.uri }).catch(() => {});
      }

      return {
        status: 'saved-native',
        locationText:
          mode === 'video'
            ? `Saved automatically to Gallery / ${folder}`
            : `Saved automatically to ${folder}`,
      };
    } catch {
      // Fall through to standard browser download
    }
  }

  // 2. Standard browser / PC / Android Chrome automatic download
  const ok = triggerBrowserDownload(url, fileName);
  if (ok) {
    return {
      status: 'downloaded',
      locationText:
        mode === 'video'
          ? 'Saved automatically to your Downloads folder'
          : 'Audio saved automatically to your Downloads folder',
    };
  }

  return {
    status: 'needs-manual',
    locationText: 'Use Share / Gallery below to save to your device',
  };
}
