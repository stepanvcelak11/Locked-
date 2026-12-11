import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { PEEK } from './lib/peek';

if (PEEK) {
  document.documentElement.classList.add('peek');
  document.getElementById('splash')?.remove();
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Let the splash finish its little unlock and hop (≈1.7 s), then fade it out.
{
  const splash = document.getElementById('splash');
  if (splash) {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const wait = Math.max(0, (reduce ? 300 : 1750) - performance.now());
    window.setTimeout(() => {
      splash.classList.add('out');
      window.setTimeout(() => splash.remove(), 400);
    }, wait);
  }
}

// Installed app: an older install may still carry the old "portrait only" setting.
// Release it at runtime so the app turns with the device (ignored where not allowed).
if (!PEEK && window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches) {
  const so = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
  so?.lock?.('any').catch(() => {});
}

if (!PEEK && 'serviceWorker' in navigator && import.meta.env.PROD) {
  // A new deploy installs a new service worker, which takes over straight away
  // (skipWaiting + clients.claim). The open page still runs the old bundle, so
  // tell it a fresh version is ready.
  let hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) window.dispatchEvent(new Event('locked:update'));
    hadController = true;
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        const check = () => reg.update().catch(() => {});
        document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check());
        window.setInterval(check, 30 * 60 * 1000);
      })
      .catch((e) => console.warn('SW registration failed', e));
  });
}
