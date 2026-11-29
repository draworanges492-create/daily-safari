/**
 * Privacy-friendly visitor counts with GoatCounter (no cookies, no personal
 * data). Off until ANALYTICS.goatcounter is set in src/game/config.ts, and
 * never on localhost, so development and tests are not counted.
 *
 * Events show up in the GoatCounter dashboard as paths like "safari-finish-daily".
 */
import { ANALYTICS } from './game/config';

interface GoatCounter {
  count?: (vars: { path: string; title?: string; event?: boolean }) => void;
}
declare global {
  interface Window {
    goatcounter?: GoatCounter;
  }
}

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\]|.*\.localhost|.*\.test)$/;
const enabled = () => !!ANALYTICS.goatcounter && !LOCAL.test(window.location.hostname);
let queue: string[] = [];

/** Loads GoatCounter, which also counts this page view. */
export function startAnalytics(): void {
  if (!enabled()) return;
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://gc.zgo.at/count.js';
  script.dataset.goatcounter = `https://${ANALYTICS.goatcounter}.goatcounter.com/count`;
  script.addEventListener('load', () => {
    const pending = queue;
    queue = [];
    pending.forEach(track);
  });
  document.head.append(script);
}

/** Counts a named event ("safari-start-daily", "share"…). */
export function track(name: string): void {
  if (!enabled()) return;
  const count = window.goatcounter?.count;
  if (count) count({ path: name, title: name, event: true });
  else if (queue.length < 50) queue.push(name);
}
