/**
 * "Install app": Chrome/Edge/Android fire beforeinstallprompt, which we keep
 * so a button can show the browser's own install dialog. iPhones have no such
 * event, so there we explain Share → Add to Home Screen instead.
 */
import { track } from './analytics';

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

export function watchInstall(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    listeners.forEach((fn) => fn());
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    track('app-installed');
    listeners.forEach((fn) => fn());
  });
}

/** Already running as an installed app. */
export const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

/** iPhone/iPad Safari, where installing goes through the Share menu. */
export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export type InstallKind = 'prompt' | 'ios' | null;
export function installKind(): InstallKind {
  if (isInstalled()) return null;
  if (deferred) return 'prompt';
  return isIos() ? 'ios' : null;
}

/** Shows the browser's install dialog. */
export async function promptInstall(): Promise<void> {
  if (!deferred) return;
  const e = deferred;
  deferred = null;
  await e.prompt();
  const { outcome } = await e.userChoice;
  track(`install-${outcome}`);
  listeners.forEach((fn) => fn());
}

/** Re-render when installing becomes possible or is done. Returns an unsubscribe. */
export function onInstallChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
