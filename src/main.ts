import './theme/theme.css';
import { startApp } from './ui/app';

startApp(document.getElementById('app')!);

// Offline support: the service worker (generated at build time with the list
// of hashed assets) precaches everything so the game runs without a network.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* offline support is best-effort */
    });
  });
}
