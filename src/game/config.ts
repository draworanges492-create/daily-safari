import type { TierNumber } from '../data/types';

/**
 * Rarity ladder — from the animals everyone spots on the trail to the one
 * almost nobody finds. Rename tiers, change points or colors HERE; nothing
 * else in the game hard-codes them.
 *
 * Tiers are decided PER PROMPT (src/game/tiers.ts): a prompt's answers are
 * ranked by how well known they are and split by PROMPT_TIER_SHARES. Tier 5,
 * Legendary, is the single least-known answer (occasionally two, see
 * LEGENDARY_*).
 */
export interface TierDef {
  tier: TierNumber;
  name: string;
  points: number;
  description: string;
  /** Badge background. Text color is chosen for contrast in `ink`. */
  color: string;
  ink: string;
  /** Key into src/theme/icons.ts */
  icon: 'paw' | 'fern' | 'canopy' | 'eye' | 'gem';
}

export const TIERS: readonly TierDef[] = [
  { tier: 1, name: 'Trailside', points: 5, description: 'The handful of answers everyone thinks of', color: '#7a6248', ink: '#fff8ec', icon: 'paw' },
  { tier: 2, name: 'Undergrowth', points: 30, description: 'Common answers', color: '#4f7a32', ink: '#f4ffe9', icon: 'fern' },
  { tier: 3, name: 'Canopy', points: 55, description: 'Less common answers', color: '#1f7a6a', ink: '#eafff9', icon: 'canopy' },
  { tier: 4, name: 'Deep Jungle', points: 85, description: 'The long tail: most answers live here', color: '#8f3b1d', ink: '#fff1ea', icon: 'eye' },
  { tier: 5, name: 'Legendary', points: 100, description: 'The single most obscure answer to the prompt', color: '#e0a526', ink: '#2a1a00', icon: 'gem' },
];

export function tierDef(tier: TierNumber): TierDef {
  return TIERS[tier - 1];
}

/** Highest tier stored on an animal (a global rarity used by the data tools). */
export const MAX_STORED_TIER = 4;

/**
 * How each prompt's answers are split, most known first (src/game/tiers.ts).
 * Shares are of the prompt's pool, clamped to min/max counts, so every prompt
 * is a pyramid: few Trailside, more Undergrowth, a big Canopy, and the rest
 * (the long tail) Deep Jungle. Legendary is the single least-known answer.
 */
export const PROMPT_TIER_SHARES = {
  trailside: { share: 0.04, min: 3, max: 10 },
  undergrowth: { share: 0.08, min: 3, max: 150 },
  canopy: { share: 0.3 },
} as const;
/**
 * A second Legendary answer is allowed only when the prompt has at least
 * this many valid answers AND the runner-up is (nearly) as obscure as the
 * rarest: its popularity within LEGENDARY_TIE of it.
 */
export const LEGENDARY_SECOND_MIN_POOL = 80;
export const LEGENDARY_TIE = 0.02;

/** First day in the archive (YYYY-MM-DD). Every day from here to yesterday is playable. */
export const ARCHIVE_START = '2026-11-01';

/** Unlimited safaris a player can start for free before the paywall. */
export const FREE_UNLIMITED = 3;

/**
 * Paywall for unlimited play. `checkoutUrl` is a payment link (e.g. a Stripe
 * Payment Link) whose success page redirects back to the game with
 * `#unlocked=<unlockCode>`; the game then unlocks unlimited play on this
 * device. Leave checkoutUrl empty to show "coming soon" instead.
 *
 * NOTE: without a server this unlock lives in the browser and can be
 * bypassed by a determined player. See the README ("Unlimited and the
 * paywall") for a server-verified option.
 */
/**
 * GoatCounter site code (the "xyz" in xyz.goatcounter.com). Empty = no analytics.
 */
export const ANALYTICS = {
  goatcounter: 'draworanges',
};

export const PAYWALL = {
  price: 'CHF 2',
  checkoutUrl: '',
  unlockCode: 'safari-unlimited',
};

/** The Daily Safari: the same prompts for everyone, once per day. */
export const SAFARI_ROUNDS = 7;
/** One answer per stop, so each stop is short. */
export const SAFARI_SECONDS = 30;
/**
 * Prompt difficulty (from prompts.json) for each of the 7 stops, so the day
 * starts gentle and ends with a tricky one.
 */
export const SAFARI_DIFFICULTY: readonly (1 | 2 | 3)[] = [1, 1, 2, 1, 2, 2, 3];
/** Prompts with fewer valid answers than this are never dealt in a timed round. */
export const MIN_PLAYABLE_POOL = 8;

/** Seconds left when the countdown starts ticking audibly / turns red. */
export const TIMER_WARNING_SECONDS = 5;



/** Public address of the game, added to shared results so others can find it. */
export const SITE_URL = 'https://draworanges492-create.github.io/daily-safari/';
