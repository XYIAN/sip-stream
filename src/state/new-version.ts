'use client';

import { useEffect, useState } from 'react';

/** Registers the service worker. Returns a function once a newer version is waiting. */
export function useNewVersion(): (() => void) | null {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    let mounted = true;
    const offer = (worker: ServiceWorker | null) => {
      // With no controller this is a first visit: nothing older is running, so nothing to offer.
      if (mounted && worker && navigator.serviceWorker.controller) setWaiting(worker);
    };

    navigator.serviceWorker.register('/sw.js').then(
      registration => {
        offer(registration.waiting);
        registration.addEventListener('updatefound', () => {
          const worker = registration.installing;
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'installed') offer(worker);
          });
        });
      },
      () => {
        // Without a service worker the app still works; it only needs a connection to open.
      }
    );
    return () => {
      mounted = false;
    };
  }, []);

  if (!waiting) return null;
  return () => {
    // Another tab may have accepted it already. Then it is running, and this tab only has to reload.
    if (waiting.state !== 'installed') return window.location.reload();
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), {
      once: true,
    });
    waiting.postMessage('use-new-version');
  };
}
