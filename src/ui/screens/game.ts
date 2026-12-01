import type { TierNumber } from '../../data/types';
import { track } from '../../analytics';
import { SITE_URL, TIERS, tierDef } from '../../game/config';
import { normalize } from '../../validation/normalize';
import {
  allAnswers,
  currentRound,
  nextRound,
  rarest,
  roundScore,
  startRound,
  totalScore,
  type GameState,
  type Round,
  safariNumber,
} from '../../game/engine';
import { FREE_UNLIMITED } from '../../game/config';
import { checkAchievements, type Achievement } from '../../game/achievements';
import { addToJournal, getJournal, getSafariStats, getUnlimited, recordArchive, recordSafari, saveUnlimited, type SafariResult } from '../../game/storage';
import { UI_ICONS } from '../../theme/icons';
import type { App, Screen } from '../app';
import { countdownTo, prettyDate, tierBadge } from '../components';
import { h, svg } from '../dom';
import { roundScreen } from './round';
import { factFor, wikipediaUrl } from '../../game/facts';

export function gameScreen(app: App): Screen {
  const state = app.game!;
  switch (state.phase) {
    case 'ready':
      return ready(app, state);
    case 'playing':
      return roundScreen(app, () => app.setGame(app.game!, { rerender: true }));
    case 'round-results':
      return stopResult(app, state);
    case 'final':
      return finalScreen(app, state);
  }
}

function topbar(app: App, label: string): HTMLElement {
  return h(
    'div',
    { class: 'topbar' },
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Home (your safari is saved)', onclick: () => app.go('home') }, svg(UI_ICONS.back)),
    h('span', { class: 'label' }, label),
    app.soundToggle(),
  );
}

/** Trail progress: one dot per stop, filled once played. */
function trail(state: GameState): HTMLElement {
  return h(
    'ol',
    { class: 'trail', 'aria-label': `Stop ${state.roundIndex + 1} of ${state.rounds.length}` },
    state.rounds.map((r, i) => {
      const played = i < state.roundIndex || (i === state.roundIndex && (state.phase === 'round-results' || state.phase === 'final'));
      const tier = r.answers[0]?.tier;
      return h('li', {
        class: played ? (tier ? `done t${tier}` : 'done none') : i === state.roundIndex ? 'here' : '',
        style: tier ? `--tier-bg:${tierDef(tier).color}` : undefined,
      });
    }),
  );
}

function ready(app: App, state: GameState): Screen {
  const start = () => {
    app.audio.unlock();
    app.audio.play('click');
    app.setGame(startRound(state, Date.now()), { rerender: true });
  };
  const el = h(
    'main',
    { class: 'centered' },
    topbar(app, modeTitle(state)),
    trail(state),
    h(
      'section',
      { class: 'panel center' },
      h('p', { class: 'label' }, `Stop ${state.roundIndex + 1} of ${state.rounds.length}`),
      h('h2', null, state.roundIndex === 0 ? 'Your safari begins' : 'Next clearing ahead'),
      h('p', { class: 'muted' }, `${state.config.secondsPerRound} seconds · one answer · the prompt appears when you start`),
      h('button', { class: 'btn primary', type: 'button', autofocus: true, onclick: start }, 'Start'),
    ),
  );
  return { el };
}

function answerLine(app: App, r: Round): HTMLElement {
  const a = r.answers[0];
  if (a) {
    return h(
      'div',
      { class: 'answer-line' },
      h('span', { class: 'nm' }, app.data.byId.get(a.animalId)!.name),
      tierBadge(a.tier),
      h('span', { class: 'pts' }, String(a.points)),
    );
  }
  return h('div', { class: 'answer-line none' }, h('span', { class: 'nm' }, 'No answer'), h('span', { class: 'pts' }, '0'));
}

/** How obscure your answer was among everything that fit. */
function rarityLine(app: App, r: Round): HTMLElement | null {
  const a = r.answers[0];
  if (!a) return null;
  const pool = [...app.data.pool(r.promptId)].map((id) => app.data.byId.get(id)!.popularity);
  const mine = app.data.byId.get(a.animalId)!.popularity;
  const pct = Math.round((100 * pool.filter((p) => p > mine).length) / pool.length);
  const total = pool.length.toLocaleString();
  return h(
    'p',
    { class: 'rarity-line' },
    pct < 1 ? `One of the best-known of ${total} possible answers` : `More obscure than ${pct}% of the ${total} possible answers`,
  );
}

/** The stop's Legendary answer, with a line about it, so every stop teaches you an animal. */
function legendLine(app: App, r: Round): HTMLElement {
  const legends = [...app.data.legendary(r.promptId)].map((id) => app.data.byId.get(id)!);
  const yours = r.answers[0]?.animalId;
  const line = yours && legends.some((a) => a.id === yours)
    ? h('p', { class: 'legend-line' }, tierBadge(5), h('strong', null, 'You found the Legendary answer!'))
    : h('p', { class: 'legend-line' }, 'Legendary answer:', h('strong', null, legends.map((a) => a.name).join(' or ')), h('span', null, `+${tierDef(5).points}`));
  const wrap = h('div', null, line);
  void factFor(legends[0].id).then((fact) => {
    if (!fact) return;
    wrap.append(
      h(
        'p',
        { class: 'fact' },
        fact.text,
        ' ',
        h('a', { href: wikipediaUrl(fact.title), target: '_blank', rel: 'noopener', class: 'fact-src' }, 'Wikipedia'),
      ),
    );
  });
  return wrap;
}

/** Straight after a stop: just what you locked in, then on to the next one. */
function stopResult(app: App, state: GameState): Screen {
  const round = currentRound(state);
  const isLast = state.roundIndex >= state.rounds.length - 1;
  const next = () => {
    app.audio.play('click');
    app.setGame(nextRound(state));
  };
  const el = h(
    'main',
    { class: 'centered' },
    topbar(app, `Stop ${state.roundIndex + 1} of ${state.rounds.length}`),
    trail(state),
    h(
      'section',
      { class: 'panel' },
      h('p', { class: 'label' }, app.data.promptById.get(round.promptId)!.text),
      answerLine(app, round),
      rarityLine(app, round),
      legendLine(app, round),
    ),
    h('p', { class: 'muted center' }, `Total ${totalScore(state)} pts`),
    h('div', { class: 'actions' }, h('button', { class: 'btn primary', type: 'button', autofocus: true, onclick: next }, isLast ? 'Finish safari' : 'Next stop')),
  );
  return { el };
}

/** Short title for the mode: "Daily Safari", "Archive · Mon 23 Nov", "Unlimited". */
function modeTitle(state: GameState): string {
  if (state.config.mode === 'unlimited') return 'Unlimited';
  if (state.config.mode === 'archive') return `Archive · #${safariNumber(state.config.date)}`;
  return `Daily Safari #${safariNumber(state.config.date)}`;
}

const TIER_EMOJI = ['🟫', '🟩', '🟦', '🟥', '🟨'];

/** Spoiler-free text to share: score plus the tier found at each stop. */
export function shareText(state: GameState): string {
  const stops = state.rounds.map((r) => (r.answers[0] ? TIER_EMOJI[r.answers[0].tier - 1] : '⬛')).join('');
  const title = state.config.mode === 'unlimited' ? 'Daily Safari · Unlimited' : `Daily Safari #${safariNumber(state.config.date)}`;
  return `${title}\n${totalScore(state)} pts\n${stops}\n${SITE_URL}`;
}

/** Copies text, falling back to a hidden text area where the clipboard API is blocked. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = h('textarea', { 'aria-hidden': 'true', style: 'position:fixed;opacity:0' }) as HTMLTextAreaElement;
    area.value = text;
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}

/** One stop on the final log; open it to browse every answer by tier. */
function logEntry(app: App, state: GameState, i: number): HTMLElement {
  const r = state.rounds[i];
  const details = h(
    'details',
    null,
    h(
      'summary',
      null,
      h('span', { class: 'idx' }, String(i + 1)),
      h('span', { class: 'body' }, h('span', { class: 'label' }, app.data.promptById.get(r.promptId)!.text), answerLine(app, r)),
    ),
  ) as HTMLDetailsElement;
  // Built on first open: a big prompt can have hundreds of answers.
  details.addEventListener('toggle', () => {
    if (details.open && details.children.length === 1) details.append(answerBrowser(app, r));
  });
  return h('li', null, details);
}

const PAGE = 60;

/** Tier chips with counts, a search box and the matching answers, rarest first. */
function answerBrowser(app: App, r: Round): HTMLElement {
  const tiers = app.data.tiers(r.promptId);
  const yours = r.answers[0]?.animalId;
  const all = [...tiers]
    .map(([id, tier]) => ({ animal: app.data.byId.get(id)!, tier }))
    .sort((a, b) => b.tier - a.tier || a.animal.popularity - b.animal.popularity || a.animal.name.localeCompare(b.animal.name));
  let filter: number | 'all' = 'all';
  let query = '';
  let shown = PAGE;

  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Filter by rarity' });
  const list = h('ul', { class: 'missed' });
  const more = h('button', { class: 'btn ghost small', type: 'button', onclick: () => { shown += PAGE * 3; paint(); } }, 'Show more');
  const status = h('p', { class: 'label dim' });
  const search = h('input', { class: 'search', type: 'search', placeholder: 'Search answers…', 'aria-label': 'Search answers' }) as HTMLInputElement;
  search.addEventListener('input', () => { query = normalize(search.value); shown = PAGE; paint(); });

  const chip = (label: string, count: number, value: number | 'all', color?: string) => {
    const b = h('button', { type: 'button', class: 'chip', style: color ? `--tier-bg:${color}` : undefined }, label, h('span', { class: 'n' }, String(count))) as HTMLButtonElement;
    b.addEventListener('click', () => { filter = value; shown = PAGE; paint(); });
    b.dataset.value = String(value);
    return b;
  };
  chips.append(
    chip('All', all.length, 'all'),
    ...[5, 4, 3, 2, 1].map((t) => chip(tierDef(t as TierNumber).name, all.filter((x) => x.tier === t).length, t, tierDef(t as TierNumber).color)),
  );

  function paint() {
    for (const b of chips.querySelectorAll<HTMLButtonElement>('.chip')) b.setAttribute('aria-pressed', String(b.dataset.value === String(filter)));
    const matches = all.filter((x) => (filter === 'all' || x.tier === filter) && (!query || normalize(x.animal.name).includes(query)));
    list.replaceChildren(
      ...matches.slice(0, shown).map((x) =>
        h(
          'li',
          { class: x.animal.id === yours ? 'yours' : '' },
          h('span', null, x.animal.name, x.animal.id === yours && h('small', null, ' · your answer')),
          tierBadge(x.tier),
          h('span', { class: 'pts' }, `+${tierDef(x.tier).points}`),
        ),
      ),
    );
    status.textContent = `${Math.min(shown, matches.length)} of ${matches.length} answers`;
    more.hidden = matches.length <= shown;
  }
  paint();
  return h('div', { class: 'missed-wrap' }, chips, search, list, h('div', { class: 'row spread' }, status, more));
}

function finalScreen(app: App, state: GameState): Screen {
  const answers = allAnswers(state);
  const best = rarest(answers, app.data);
  const total = totalScore(state);
  const counts = TIERS.map((t) => answers.filter((a) => a.tier === t.tier).length);
  const mode = state.config.mode;
  const result: SafariResult = {
    date: state.config.date,
    score: total,
    finds: answers.length,
    roundScores: state.rounds.map(roundScore),
    tierCounts: counts,
    rarestId: best?.animalId ?? null,
  };
  // Only today's safari counts for streaks and stats; archive days keep their
  // score; unlimited games keep a best score.
  let first = false;
  let newBest = false;
  if (mode === 'daily') {
    const outcome = recordSafari(result);
    first = outcome.first;
    newBest = outcome.newBest;
  } else if (mode === 'archive') {
    first = recordArchive(result);
  } else if (!state.recorded) {
    const u = getUnlimited();
    newBest = total > u.best;
    saveUnlimited({ ...u, best: Math.max(u.best, total) });
    app.setGame({ ...state, recorded: true }, { rerender: false });
    first = true;
  }
  let unlocked: Achievement[] = [];
  if (first) {
    track(`safari-finish-${mode}`);
    addToJournal(answers.map((a) => a.animalId));
    unlocked = checkAchievements(
      {
        stopTiers: state.rounds.map((r) => r.answers[0]?.tier ?? null),
        score: total,
        streak: mode === 'daily' ? getSafariStats().streak : 0,
        journal: getJournal().size,
      },
      state.config.date,
    );
    unlocked.forEach((a) => track(`achievement-${a.id}`));
    app.audio.play('fanfare');
  }
  const stats = getSafariStats();
  const unlimited = getUnlimited();

  // Phones get the system share sheet (WhatsApp, Messages…); elsewhere the result is copied.
  const canShare = typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const shareBtn = h('button', { class: 'btn ghost', type: 'button' }, canShare ? 'Share result' : 'Copy result') as HTMLButtonElement;
  shareBtn.addEventListener('click', async () => {
    const text = shareText(state);
    if (canShare) {
      try {
        await navigator.share({ text });
        track('result-shared');
        return;
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
      }
    }
    const copied = await copyText(text);
    if (copied) track('result-copied');
    shareBtn.textContent = copied ? 'Copied' : 'Couldn’t copy';
  });
  const countdown = h('span', null, countdownTo());
  const timer = window.setInterval(() => (countdown.textContent = countdownTo()), 1000);

  const el = h(
    'main',
    null,
    topbar(app, mode === 'unlimited' ? 'Unlimited' : `#${safariNumber(state.config.date)} · ${prettyDate(state.config.date)}`),
    h(
      'section',
      { class: 'score-head center' },
      h('p', { class: 'label' }, mode === 'daily' ? 'Today’s safari' : mode === 'archive' ? 'Archive safari' : 'Unlimited safari'),
      h('p', { class: 'big-score' }, total),
      newBest && h('p', { class: 'pb' }, 'New best'),
      h('p', { class: 'muted' }, `${answers.length} of ${state.rounds.length} stops scored`),
      best &&
        h(
          'p',
          { class: 'rarest-find' },
          h('span', { class: 'label' }, 'Rarest find'),
          h('strong', null, app.data.byId.get(best.animalId)!.name),
          tierBadge(best.tier),
        ),
    ),
    unlocked.length > 0 &&
      h(
        'section',
        { class: 'unlocked', role: 'status' },
        h('p', { class: 'label' }, unlocked.length === 1 ? 'Achievement unlocked' : `${unlocked.length} achievements unlocked`),
        h('ul', null, unlocked.map((a) => h('li', null, h('strong', null, a.name), h('span', null, a.description)))),
        h('button', { class: 'btn ghost small', type: 'button', onclick: () => app.go('journal') }, 'See all achievements'),
      ),
    h('div', { class: 'section-title' }, h('span', { class: 'label' }, 'Field log'), h('span', { class: 'label dim' }, 'Tap a stop for every answer')),
    h('ol', { class: 'log' }, state.rounds.map((_, i) => logEntry(app, state, i))),
    h('div', { class: 'section-title' }, h('span', { class: 'label' }, 'Logbook')),
    h(
      'p',
      { class: 'logbook label' },
      mode === 'unlimited'
        ? `Unlimited played ${unlimited.played} · Best ${unlimited.best}${unlimited.unlocked ? '' : ` · ${Math.max(0, FREE_UNLIMITED - unlimited.played)} free left`}`
        : `Streak ${stats.streak} · Played ${stats.played} · Best streak ${stats.bestStreak} · Best ${stats.bestScore}`,
    ),
    h(
      'div',
      { class: 'actions' },
      shareBtn,
      mode === 'unlimited' &&
        h('button', { class: 'btn primary', type: 'button', autofocus: true, onclick: () => app.playUnlimited() }, 'Play another'),
      mode === 'archive' && h('button', { class: 'btn', type: 'button', onclick: () => app.go('archive') }, 'Back to archive'),
      h('button', { class: mode === 'unlimited' ? 'btn' : 'btn primary', type: 'button', autofocus: mode !== 'unlimited', onclick: () => app.go('home') }, 'Home'),
    ),
    mode === 'daily' && h('p', { class: 'muted center small' }, 'Next safari in ', countdown),
  );
  return { el, dispose: () => window.clearInterval(timer) };
}
