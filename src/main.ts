import './theme/theme.css';
import { startAnalytics } from './analytics';
import { watchInstall } from './install';
import { startApp } from './ui/app';

watchInstall();
startApp(document.getElementById('app')!);
startAnalytics();

// Offline support: the service worker (generated at build time with the list
// of hashed assets) precaches everything so the game runs without a network.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* offline support is best-effort */
    });
  });
}
