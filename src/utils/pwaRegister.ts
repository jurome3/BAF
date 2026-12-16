export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      void registration.update();

      if (registration.waiting) {
        registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      }

      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        if (!newWorker) return;
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            newWorker.postMessage({ type: 'SKIP_WAITING' });
          }
        });
      });

      // Warm cache only for static assets/images/manifests (skip Vite dev modules & deps)
      setTimeout(() => {
        const controller = navigator.serviceWorker.controller || registration.active;
        if (!controller) return;
        const resources = performance
          .getEntriesByType('resource')
          .map((r) => r.name)
          .filter((url) => {
            if (!url.startsWith(window.location.origin)) return false;
            return (
              !url.includes('/node_modules/') &&
              !url.includes('/@vite/') &&
              !url.includes('/@fs/') &&
              !/\/src\/.*\.(ts|tsx|js|jsx|css)(\?|$)/.test(url)
            );
          });
        if (resources.length > 0) {
          controller.postMessage({ type: 'WARM_CACHE', urls: resources });
        }
      }, 2500);
    } catch {
      // SW registration may be skipped in restricted frames; app continues seamlessly
    }
  });
}
