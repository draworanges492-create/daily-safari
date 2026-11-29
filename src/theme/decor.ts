/**
 * Decorative jungle scenery, built as layered SVG at startup (no image files,
 * so it stays tiny and works offline). Purely visual and aria-hidden.
 *
 * Layers, back to front: light shafts, misty far canopy, mid-ground trunks and
 * crowns, hanging vines, foreground leaves framing the screen, fireflies.
 */
import { mulberry32 } from '../game/rng';

type Rand = () => number;
const f = (n: number) => n.toFixed(1);

/** A broad leaf pointing up from (0,0): blade, midrib and side veins. */
function broadLeaf(len: number, width: number, fill: string, vein: string, slits = 0, rand: Rand = Math.random): string {
  const w = width / 2;
  const blade = `M0 0 C ${f(w * 1.1)} ${f(-len * 0.2)} ${f(w * 1.05)} ${f(-len * 0.7)} 0 ${f(-len)} C ${f(-w * 1.05)} ${f(-len * 0.7)} ${f(-w * 1.1)} ${f(-len * 0.2)} 0 0Z`;
  let veins = '';
  const n = 9;
  for (let i = 1; i < n; i++) {
    const y = -len * (i / n);
    const span = Math.sin((i / n) * Math.PI) * w * 0.95;
    veins += `M0 ${f(y)} Q ${f(span * 0.5)} ${f(y - len * 0.03)} ${f(span)} ${f(y - len * 0.08)}`;
    veins += `M0 ${f(y)} Q ${f(-span * 0.5)} ${f(y - len * 0.03)} ${f(-span)} ${f(y - len * 0.08)}`;
  }
  // Monstera-style splits: wedges cut in from the edge, drawn in the backdrop color.
  let cuts = '';
  for (let i = 0; i < slits; i++) {
    const t = 0.25 + (i / Math.max(1, slits)) * 0.6 + rand() * 0.04;
    const y = -len * t;
    const edge = Math.sin(t * Math.PI) * w * 1.02;
    const side = i % 2 === 0 ? 1 : -1;
    cuts += `<path d="M${f(edge * side)} ${f(y)} L${f(edge * 0.25 * side)} ${f(y - len * 0.05)} L${f(edge * side)} ${f(y - len * 0.07)}Z" fill="var(--jungle-deep)"/>`;
  }
  return `<path d="${blade}" fill="${fill}"/><path d="M0 0 L0 ${f(-len * 0.97)}" stroke="${vein}" stroke-width="${f(width * 0.03)}" fill="none" opacity=".75"/><path d="${veins}" stroke="${vein}" stroke-width="${f(width * 0.01)}" fill="none" opacity=".35"/>${cuts}`;
}

/** A palm frond: an arching stem with narrow leaflets on both sides. */
function palmFrond(len: number, fill: string, rand: Rand): string {
  const bend = len * 0.35;
  const stem = `M0 0 Q ${f(bend)} ${f(-len * 0.55)} ${f(bend * 0.6)} ${f(-len)}`;
  let leaflets = '';
  const n = 22;
  for (let i = 2; i < n; i++) {
    const t = i / n;
    // point on the quadratic stem
    const x = 2 * (1 - t) * t * bend + t * t * bend * 0.6;
    const y = 2 * (1 - t) * t * (-len * 0.55) + t * t * -len;
    const l = len * 0.36 * Math.sin(t * Math.PI * 0.95) + 8;
    for (const side of [1, -1]) {
      const ang = (side === 1 ? -0.25 : -2.9) + (rand() - 0.5) * 0.25 + t * 0.35 * side;
      const ex = x + Math.cos(ang) * l;
      const ey = y + Math.sin(ang) * l + l * 0.45;
      // leaflet = narrow leaf from the stem point to (ex, ey)
      const mx = (x + ex) / 2;
      const my = (y + ey) / 2;
      const dx = ex - x;
      const dy = ey - y;
      const n = Math.hypot(dx, dy) || 1;
      const w = l * 0.11;
      const nx = (-dy / n) * w;
      const ny = (dx / n) * w;
      leaflets += `M${f(x)} ${f(y)} Q${f(mx + nx)} ${f(my + ny)} ${f(ex)} ${f(ey)} Q${f(mx - nx)} ${f(my - ny)} ${f(x)} ${f(y)}Z`;
    }
  }
  return `<path d="${stem}" stroke="${fill}" stroke-width="${f(len * 0.018)}" fill="none" stroke-linecap="round"/><path d="${leaflets}" fill="${fill}"/>`;
}

/** A row of rounded tree crowns along a skyline, for the far/mid canopy. */
function canopyBand(width: number, top: number, bottom: number, bumps: number, rand: Rand, fill: string): string {
  let d = `M0 ${bottom} L0 ${f(top + rand() * 30)}`;
  let x = 0;
  const step = width / bumps;
  for (let i = 0; i < bumps; i++) {
    const nx = x + step * (0.7 + rand() * 0.6);
    const peak = top - rand() * 70;
    d += ` C ${f(x + step * 0.1)} ${f(peak)} ${f(nx - step * 0.1)} ${f(peak)} ${f(nx)} ${f(top + rand() * 40)}`;
    x = nx;
  }
  d += ` L${width} ${bottom}Z`;
  return `<path d="${d}" fill="${fill}"/>`;
}

export function jungleScenery(): HTMLElement {
  const rand = mulberry32(20261128);
  const W = 1600;
  const H = 1000;

  const rays = [0.18, 0.34, 0.55, 0.72]
    .map((p, i) => {
      const x = W * p;
      return `<polygon class="ray r${i}" points="${f(x - 30)},0 ${f(x + 40)},0 ${f(x + 260)},${H} ${f(x + 60)},${H}" fill="url(#ray)"/>`;
    })
    .join('');

  let trunks = '';
  for (let i = 0; i < 9; i++) {
    const x = (W / 9) * i + rand() * 120;
    const w = 14 + rand() * 26;
    trunks += `<path d="M${f(x)} ${H} C ${f(x + 6)} 700 ${f(x - 10)} 420 ${f(x + rand() * 30)} 180 L ${f(x + w)} 180 C ${f(x + w + 10)} 420 ${f(x + w - 4)} 700 ${f(x + w + 8)} ${H}Z" fill="url(#bark)"/>`;
  }

  const far = `<svg class="layer far" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="ray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c8" stop-opacity=".22"/><stop offset="1" stop-color="#fff6c8" stop-opacity="0"/></linearGradient>
      <linearGradient id="bark" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0a2016"/><stop offset=".35" stop-color="#1c3d2b"/><stop offset="1" stop-color="#0c2419"/></linearGradient>
      <linearGradient id="mist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--mist)" stop-opacity="0"/><stop offset=".5" stop-color="var(--mist)" stop-opacity=".35"/><stop offset="1" stop-color="var(--mist)" stop-opacity="0"/></linearGradient>
    </defs>
    ${rays}
    ${canopyBand(W, 380, H, 14, rand, 'var(--canopy-far)')}
    <rect x="0" y="420" width="${W}" height="220" fill="url(#mist)"/>
    ${trunks}
    ${canopyBand(W, 560, H, 10, rand, 'var(--canopy-mid)')}
    <rect x="0" y="640" width="${W}" height="200" fill="url(#mist)" opacity=".6"/>
    ${canopyBand(W, 800, H, 8, rand, 'var(--canopy-near)')}
  </svg>`;


  // Foreground leaves frame the bottom corners; palm fronds hang from the top.
  const leafBL = `<svg class="layer leaves-bl" viewBox="0 0 520 520" xmlns="http://www.w3.org/2000/svg">
    <g transform="translate(60 560) rotate(28)">${broadLeaf(430, 250, 'var(--leaf-a)', 'var(--leaf-vein)', 6, rand)}</g>
    <g transform="translate(-20 540) rotate(58)">${broadLeaf(380, 170, 'var(--leaf-b)', 'var(--leaf-vein)', 0, rand)}</g>
    <g transform="translate(150 560) rotate(8)">${broadLeaf(300, 130, 'var(--leaf-c)', 'var(--leaf-vein)', 0, rand)}</g>
  </svg>`;
  const leafBR = `<svg class="layer leaves-br" viewBox="0 0 520 520" xmlns="http://www.w3.org/2000/svg">
    <g transform="translate(470 560) rotate(-32)">${broadLeaf(440, 230, 'var(--leaf-b)', 'var(--leaf-vein)', 0, rand)}</g>
    <g transform="translate(540 520) rotate(-62)">${broadLeaf(360, 220, 'var(--leaf-a)', 'var(--leaf-vein)', 5, rand)}</g>
    <g transform="translate(380 580) rotate(-10)">${broadLeaf(260, 110, 'var(--leaf-c)', 'var(--leaf-vein)', 0, rand)}</g>
  </svg>`;
  const frondTL = `<svg class="layer fronds-tl" viewBox="0 0 600 420" xmlns="http://www.w3.org/2000/svg">
    <g transform="translate(-40 -30) rotate(150)">${palmFrond(520, 'var(--frond)', rand)}</g>
    <g transform="translate(-60 120) rotate(118)">${palmFrond(420, 'var(--frond-2)', rand)}</g>
  </svg>`;
  const frondTR = `<svg class="layer fronds-tr" viewBox="0 0 600 420" xmlns="http://www.w3.org/2000/svg">
    <g transform="translate(640 -40) rotate(-150) scale(-1 1)">${palmFrond(540, 'var(--frond)', rand)}</g>
    <g transform="translate(660 140) rotate(-122) scale(-1 1)">${palmFrond(400, 'var(--frond-2)', rand)}</g>
  </svg>`;

  let flies = '';
  for (let i = 0; i < 6; i++) {
    flies += `<span class="firefly" style="left:${f(rand() * 100)}%;top:${f(30 + rand() * 65)}%;animation-delay:${f(rand() * -12)}s;animation-duration:${f(9 + rand() * 8)}s"></span>`;
  }

  const el = document.createElement('div');
  el.className = 'scenery';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = far + frondTL + frondTR + leafBL + leafBR + flies + '<div class="vignette"></div>';
  return el;
}
