/** Inline SVG icons. All use currentColor so badges control the color. */
import type { TierDef } from '../game/config';

const wrap = (body: string) =>
  `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

export const TIER_ICONS: Record<TierDef['icon'], string> = {
  // Trailside: a pawprint in the mud.
  paw: wrap(
    '<ellipse cx="12" cy="16" rx="5" ry="4.2"/><ellipse cx="5.2" cy="10.6" rx="2" ry="2.6"/><ellipse cx="9.2" cy="6.6" rx="2" ry="2.7"/><ellipse cx="14.8" cy="6.6" rx="2" ry="2.7"/><ellipse cx="18.8" cy="10.6" rx="2" ry="2.6"/>',
  ),
  // Undergrowth: a fern frond.
  fern: wrap(
    '<path d="M12 22V5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none"/><path d="M12 6c-2-2-4-2.4-6-2 1 2 3 3 6 3zM12 6c2-2 4-2.4 6-2-1 2-3 3-6 3zM12 10c-2.6-2-5.2-2.4-7.6-1.6 1.4 2.2 4 3.2 7.6 2.6zM12 10c2.6-2 5.2-2.4 7.6-1.6-1.4 2.2-4 3.2-7.6 2.6zM12 14.5c-3-1.8-6-2-8.4-1 1.6 2.4 4.6 3.2 8.4 2.4zM12 14.5c3-1.8 6-2 8.4-1-1.6 2.4-4.6 3.2-8.4 2.4zM12 19c-2.4-1.2-4.8-1.2-6.8-.4 1.4 1.8 3.8 2.2 6.8 1.6zM12 19c2.4-1.2 4.8-1.2 6.8-.4-1.4 1.8-3.8 2.2-6.8 1.6z"/>',
  ),
  // Canopy: a broad rainforest tree.
  canopy: wrap(
    '<path d="M4 11.5c-1.6-.4-2.4-2-1.8-3.5.6-1.4 2.2-2 3.6-1.5C6.4 4 8.6 2.6 11 3c1.3-1 3.3-1 4.6.2 2.2-.4 4.4 1.1 4.6 3.4 1.6.5 2.4 2.2 1.7 3.7-.6 1.3-2 1.9-3.4 1.6-1 1.3-2.8 1.7-4.3 1H9.8c-1.6.8-3.6.4-4.6-1z"/><path d="M11 12.2h2.2l.4 6.3 2.6 2.7H8l2.6-2.7z"/>',
  ),
  // Deep Jungle: eyes watching from the dark.
  eye: wrap(
    '<path d="M1.5 12s3.8-6.5 10.5-6.5S22.5 12 22.5 12s-3.8 6.5-10.5 6.5S1.5 12 1.5 12z"/><ellipse cx="12" cy="12" rx="1.6" ry="4" fill="#000" fill-opacity=".75"/><circle cx="13.3" cy="10" r=".9" fill="#fff"/>',
  ),
  // Legendary: a cut gem.
  gem: wrap(
    '<path d="M6.5 3.5h11l4.5 6-10 11-10-11z"/><path d="M2 9.5h20M9 3.5 7.5 9.5 12 20.5 16.5 9.5 15 3.5" stroke="#000" stroke-opacity=".28" stroke-width="1.1" fill="none" stroke-linejoin="round"/>',
  ),
};

export const UI_ICONS = {
  soundOn: wrap('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.6 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/>'),
  soundOff: wrap('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'),
  back: wrap('<path d="M14.5 5 7.5 12l7 7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'),
  check: wrap('<path d="m5 12.5 4.2 4.2L19 7" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'),
  sparkle: wrap('<path d="M12 2.5 13.9 9l6.6 3-6.6 3L12 21.5 10.1 15 3.5 12l6.6-3z"/>'),
  book: wrap('<path d="M4 4.5c3-.8 5.6-.4 8 1.2 2.4-1.6 5-2 8-1.2v14c-3-.8-5.6-.4-8 1.2-2.4-1.6-5-2-8-1.2z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 5.7v14" stroke="currentColor" stroke-width="1.8"/>'),
  play: wrap('<path d="M8 5.5v13l10.5-6.5z"/>'),
  users: wrap('<circle cx="9" cy="8.5" r="3.3"/><path d="M2.5 19.5c.6-3.6 3.2-5.6 6.5-5.6s5.9 2 6.5 5.6z"/><circle cx="17" cy="9.5" r="2.6" opacity=".7"/><path d="M15.8 14.2c2.9-.4 5.2 1.2 5.7 4.3h-4.4" opacity=".7"/>'),
  calendar: wrap('<rect x="3.5" y="5" width="17" height="15" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'),
  person: wrap('<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20c.8-4.2 3.8-6.4 7.5-6.4s6.7 2.2 7.5 6.4z"/>'),
};
