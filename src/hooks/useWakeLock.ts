import { useCallback, useEffect, useRef, useState } from 'react';

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener: (type: 'release', listener: () => void) => void;
}

/** Keeps the mobile screen awake via Screen Wake Lock API while enabled. */
export function useWakeLock(enabled: boolean) {
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);
  const [active, setActive] = useState(false);

  const requestLock = useCallback(async () => {
    try {
      const nav = navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
      };
      if (!nav.wakeLock) return;
      if (sentinelRef.current && !sentinelRef.current.released) {
        setActive(true);
        return;
      }
      const lock = await nav.wakeLock.request('screen');
      sentinelRef.current = lock;
      setActive(true);
      lock.addEventListener('release', () => {
        setActive(false);
        sentinelRef.current = null;
      });
    } catch {
      setActive(false);
    }
  }, []);

  const releaseLock = useCallback(async () => {
    if (sentinelRef.current) {
      try {
        await sentinelRef.current.release();
      } catch {
        // ignore
      }
      sentinelRef.current = null;
      setActive(false);
    }
  }, []);

  useEffect(() => {
    if (enabled) {
      void requestLock();
    } else {
      void releaseLock();
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && enabled) {
        void requestLock();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      void releaseLock();
    };
  }, [enabled, requestLock, releaseLock]);

  return { active };
}
