import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import { detectKioskUrlMode } from './utils/kioskShareUtils';
import './index.css';

const StandaloneKioskPage = lazy(() =>
  import('./components/StandaloneKioskPage').then((m) => ({ default: m.StandaloneKioskPage }))
);

// PWA Service Worker: only register in production, clean up in development
if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    import('virtual:pwa-register').then(({ registerSW }) => {
      registerSW({ immediate: true });
    }).catch(() => {});
  } else {
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      for (const reg of registrations) {
        reg.unregister();
      }
    }).catch(() => {});
  }
}

const kioskMode = typeof window !== 'undefined' ? detectKioskUrlMode(window.location) : { kind: 'none' as const };

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      {kioskMode.kind !== 'none' ? (
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#0B101D] text-[#F1F5F9] flex items-center justify-center text-sm font-semibold">
              Dijital Pano açılıyor...
            </div>
          }
        >
          <StandaloneKioskPage mode={kioskMode} />
        </Suspense>
      ) : (
        <App />
      )}
    </ErrorBoundary>
  </StrictMode>,
);
