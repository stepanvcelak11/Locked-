import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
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
