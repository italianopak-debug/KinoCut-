import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

function isNativeApp(): boolean {
  const win = window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean };
  };
  return Boolean(
    win.Capacitor?.isNativePlatform?.() || window.location.protocol === 'capacitor:'
  );
}

if ('serviceWorker' in navigator) {
  if (isNativeApp()) {
    // Unregister any cached SW inside Capacitor APK so stale caches never cause a white screen
    navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((reg) => {
        void reg.unregister();
      });
    }).catch(() => {});
  } else if (window.location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected error occurred while loading the app.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-[#090A0D] text-[#F4F5F7] flex items-center justify-center p-6">
          <div className="w-full max-w-sm rounded-2xl bg-[#12141A] border border-white/10 p-5 text-center space-y-4">
            <h1 className="text-base font-semibold text-amber-400">R.H.N Reels Pro</h1>
            <p className="text-xs text-white/75 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] rounded-xl bg-amber-500 text-[#090A0D] font-semibold text-sm"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function showBootError(message: string) {
  const rootEl = document.getElementById('root');
  if (!rootEl || rootEl.childElementCount > 0) return;
  const wrap = document.createElement('div');
  wrap.style.cssText =
    'min-height:100vh;background:#090A0D;color:#F4F5F7;display:flex;align-items:center;justify-content:center;padding:24px;font-family:system-ui,sans-serif;';
  const card = document.createElement('div');
  card.style.cssText =
    'max-width:340px;width:100%;background:#12141A;border:1px solid rgba(255,255,255,0.12);border-radius:16px;padding:20px;text-align:center;';
  const title = document.createElement('div');
  title.textContent = 'R.H.N Reels Pro';
  title.style.cssText = 'color:#F59E0B;font-weight:700;margin-bottom:8px;';
  const msg = document.createElement('div');
  msg.textContent = message;
  msg.style.cssText = 'color:rgba(255,255,255,0.8);font-size:12px;word-break:break-word;margin-bottom:14px;';
  const btn = document.createElement('button');
  btn.textContent = 'Reload App';
  btn.style.cssText =
    'width:100%;padding:12px;border:none;border-radius:12px;background:#F59E0B;color:#090A0D;font-weight:700;font-size:14px;';
  btn.onclick = () => window.location.reload();
  card.appendChild(title);
  card.appendChild(msg);
  card.appendChild(btn);
  wrap.appendChild(card);
  rootEl.appendChild(wrap);
}

window.addEventListener('error', (e) => {
  showBootError(e.message || 'App failed to start.');
});
window.addEventListener('unhandledrejection', (e) => {
  const reason = e.reason instanceof Error ? e.reason.message : String(e.reason || 'Startup error');
  showBootError(reason);
});

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
