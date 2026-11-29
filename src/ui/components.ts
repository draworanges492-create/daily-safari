import type { TierNumber } from '../data/types';
import { tierDef } from '../game/config';
import { TIER_ICONS } from '../theme/icons';
import { h, svg } from './dom';

/** Tier badge: icon + name + color — color is never the only signal. */
export function tierBadge(tier: TierNumber, size: 'sm' | 'lg' = 'sm'): HTMLElement {
  const def = tierDef(tier);
  return h(
    'span',
    {
      class: `badge t${tier} ${size === 'lg' ? 'lg' : ''}`,
      style: `--tier-bg:${def.color};--tier-ink:${def.ink}`,
      title: `${def.name}: ${def.description} (${def.points} pts)`,
    },
    svg(TIER_ICONS[def.icon]),
    def.name,
  );
}

export function plural(n: number, word: string, pluralWord = `${word}s`): string {
  return `${n} ${n === 1 ? word : pluralWord}`;
}

/** "Saturday 28 November" from YYYY-MM-DD. */
export function prettyDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
}

/** Time until local midnight as H:MM:SS. */
export function countdownTo(now = new Date()): string {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const s = Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 1000));
  const p = (n: number) => String(n).padStart(2, '0');
  return `${Math.floor(s / 3600)}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}
