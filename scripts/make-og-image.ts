/**
 * Renders public/og-image.png (1200×630), the picture shown when a link to the
 * game is pasted into WhatsApp, iMessage, Discord, X…
 *
 *   npx tsx scripts/make-og-image.ts
 */
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { TIERS } from '../src/game/config';
import { ROOT } from './lib';

const leaf = (x: number, y: number, s: number, r: number, fill: string) =>
  `<path transform="translate(${x} ${y}) rotate(${r}) scale(${s})" fill="${fill}" d="M0 0 C 40 -60, 140 -70, 220 0 C 140 70, 40 60, 0 0 Z"/>`;

const tiers = [...TIERS]
  .reverse()
  .map(
    (t) => `<div class="tier"><span class="dot" style="background:${t.color}"></span><span class="name">${t.name}</span><span class="pts">${t.points}</span></div>`,
  )
  .join('');

const html = `<!doctype html><html><head><style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 630px; overflow: hidden; position: relative;
    background: radial-gradient(ellipse at 30% 40%, #1d3b2c 0%, #0f2219 55%, #08140f 100%);
    font-family: system-ui, -apple-system, 'Helvetica Neue', sans-serif; color: #ece8dc; }
  svg.leaves { position: absolute; inset: 0; }
  .copy { position: absolute; left: 80px; top: 92px; width: 640px; }
  .kicker { font-size: 22px; letter-spacing: 0.22em; text-transform: uppercase; color: #a7b3a6; font-weight: 600; }
  h1 { font-family: 'Iowan Old Style', Palatino, Georgia, serif; font-weight: 600; font-size: 104px; line-height: 1; margin-top: 18px; }
  .tag { font-size: 34px; line-height: 1.3; color: #d6d2c4; margin-top: 26px; }
  .prompt { margin-top: 44px; display: inline-block; padding: 18px 26px; border-radius: 14px;
    border: 1.5px solid rgba(236,232,220,0.24); background: rgba(10,22,16,0.6); font-size: 27px; color: #ece8dc; }
  .prompt b { color: #d8b25a; font-weight: 600; }
  .tiers { position: absolute; right: 80px; top: 120px; width: 330px; padding: 26px 30px; border-radius: 18px;
    background: rgba(10,22,16,0.66); border: 1.5px solid rgba(236,232,220,0.14); }
  .tier { display: flex; align-items: center; gap: 16px; font-size: 27px; padding: 13px 0; border-bottom: 1px solid rgba(236,232,220,0.1); }
  .tier:last-child { border-bottom: 0; }
  .dot { width: 20px; height: 20px; border-radius: 50%; flex: none; }
  .name { flex: 1; }
  .pts { color: #a7b3a6; font-variant-numeric: tabular-nums; font-weight: 600; }
</style></head><body>
  <svg class="leaves" viewBox="0 0 1200 630">
    ${leaf(-40, 600, 1.6, -40, '#10291a')}${leaf(-20, 520, 1.1, -10, '#15331f')}${leaf(80, 660, 1.3, -70, '#1b3d25')}
    ${leaf(1240, 650, 1.5, -150, '#10291a')}${leaf(1230, 40, 1.2, 160, '#122c1d')}${leaf(1000, -30, 0.9, 120, '#15331f')}
    ${leaf(420, -40, 0.8, 70, '#112a1c')}
    <g fill="#efe8b0">${[[560, 520, 3], [690, 470, 2], [880, 560, 2.5], [470, 80, 2], [760, 60, 2.5]]
      .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" opacity="0.55"/>`)
      .join('')}</g>
  </svg>
  <div class="copy">
    <div class="kicker">A daily animal game</div>
    <h1>Daily Safari</h1>
    <p class="tag">7 prompts, 30 seconds, one animal each.<br>The rarer your answer, the more it scores.</p>
    <div class="prompt">Name a <b>marsupial</b> found only in <b>Australia</b></div>
  </div>
  <div class="tiers">${tiers}</div>
</body></html>`;

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.screenshot({ path: join(ROOT, 'public', 'og-image.png') });
await browser.close();
console.log('public/og-image.png written');
