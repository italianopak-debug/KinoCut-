import React, { useState } from 'react';
import { Smartphone, X, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        onClick={() => void install()}
        className="min-h-[36px] px-3 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
      >
        <Smartphone className="w-3.5 h-3.5 text-amber-400" />
        <span className="hidden sm:inline">Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          onClick={() => setShowGuide(true)}
          className="min-h-[36px] px-3 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Smartphone className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden sm:inline">Install</span>
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl bg-[#12141A] border border-white/10 p-5 text-white shadow-2xl">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-semibold">Install R.H.N Reels Pro 11</h3>
                <button
                  onClick={() => setShowGuide(false)}
                  aria-label="Close install guide"
                  className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm text-white/75 leading-relaxed">
                1. Tap the <strong className="text-white">Share</strong> button in your browser toolbar.
                <br />
                2. Select <strong className="text-white">Add to Home Screen</strong> to launch R.H.N Reels Pro 11 by rohaanrhn@gmail.com like a native app.
              </p>
              <button
                onClick={() => setShowGuide(false)}
                className="mt-4 w-full min-h-[42px] rounded-lg bg-amber-500 text-[#090A0D] text-sm font-semibold"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 left-3 z-50 flex items-center gap-2 rounded-lg bg-amber-500 text-[#090A0D] px-3 py-1.5 text-xs font-semibold shadow-lg">
      <WifiOff className="w-3.5 h-3.5" />
      <span>Offline mode</span>
    </div>
  );
};
