/**
 * Renders the app icons (public/icon-192.png, icon-512.png, apple-touch-icon.png)
 * from the paw print in favicon.svg, so the game can be installed to a home screen.
 *
 *   npx tsx scripts/make-icons.ts
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { ROOT } from './lib';

// Full-bleed square (no rounded corners): phones apply their own mask.
const paw = readFileSync(join(ROOT, 'public', 'favicon.svg'), 'utf8').replace('rx="16"', 'rx="0"');
const browser = await chromium.launch({ channel: 'chrome' });
for (const [file, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]] as const) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>*{margin:0}svg{width:${size}px;height:${size}px;display:block}</style>${paw}`);
  await page.screenshot({ path: join(ROOT, 'public', file) });
  await page.close();
}
await browser.close();
