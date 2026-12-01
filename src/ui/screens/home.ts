import { FREE_UNLIMITED, SAFARI_ROUNDS, SAFARI_SECONDS, TIERS } from '../../game/config';
import { safariDate, safariNumber, totalScore } from '../../game/engine';
import { getJournal, getSafariResult, getSafariStats, getUnlimited, previousDate } from '../../game/storage';
import { installKind, onInstallChange, promptInstall } from '../../install';
import type { App, Screen } from '../app';
import { countdownTo, prettyDate, tierBadge } from '../components';
import { h } from '../dom';

/** Three-line rules, open for first-time players and folded away after that. */
function howToPlay(open: boolean): HTMLElement {
  const top = TIERS.at(-1)!;
  const low = TIERS[0];
  const el = h(
    'details',
    { class: 'how-to' },
    h('summary', null, 'How to play'),
    h(
      'ol',
      null,
      h('li', null, 'Each stop shows a prompt, like “a marsupial found only in Australia”. Type an animal that fits.'),
      h('li', null, 'Wrong guess? Just try another. The first animal that fits locks in as your answer.'),
      h('li', null, `Rarer answers score more: from ${low.name} (${low.points} pts) up to ${top.name} (${top.points} pts), the single most obscure answer.`),
    ),
  ) as HTMLDetailsElement;
  el.open = open;
  return el;
}

/** Bars for the last 7 days' scores (out of the 700 possible), today on the right. */
function lastWeek(today: string): HTMLElement | null {
  const days: string[] = [today];
  while (days.length < 7) days.unshift(previousDate(days[0]));
  const results = days.map((d) => getSafariResult(d));
  if (!results.some(Boolean)) return null;
  const max = SAFARI_ROUNDS * TIERS.at(-1)!.points;
  return h(
    'section',
    { class: 'week', 'aria-label': 'Your scores over the last 7 days' },
    h('p', { class: 'label' }, 'Last 7 days'),
    h(
      'div',
      { class: 'week-bars' },
      days.map((d, i) => {
        const r = results[i];
        const [y, m, dd] = d.split('-').map(Number);
        const day = new Date(y, m - 1, dd).toLocaleDateString(undefined, { weekday: 'narrow' });
        return h(
          'div',
          { class: `week-day${d === today ? ' today' : ''}`, title: r ? `${prettyDate(d)}: ${r.score} pts` : `${prettyDate(d)}: not played` },
          h('span', { class: 'week-score' }, r ? String(r.score) : ''),
          h('span', { class: 'week-track' }, h('span', { class: `week-bar${r ? '' : ' empty'}`, style: `height:${r ? Math.max(4, (100 * r.score) / max) : 0}%` })),
          h('span', { class: 'week-label' }, day),
        );
      }),
    ),
  );
}

/** "Install app" where the browser allows it; how-to on iPhone. */
function installBox(): { el: HTMLElement; off: () => void } {
  const box = h('div', { class: 'install' });
  const paint = () => {
    const kind = installKind();
    if (kind === 'prompt') {
      box.replaceChildren(
        h('button', { class: 'btn ghost small', type: 'button', onclick: () => void promptInstall() }, 'Install app'),
        h('span', { class: 'muted small' }, 'Play from your home screen, even offline'),
      );
    } else if (kind === 'ios') {
      const tip = h('p', { class: 'muted small', hidden: true }, 'In Safari, tap Share, then “Add to Home Screen”.');
      box.replaceChildren(
        h('button', { class: 'btn ghost small', type: 'button', onclick: () => (tip.hidden = !tip.hidden) }, 'Add to Home Screen'),
        tip,
      );
    } else box.replaceChildren();
  };
  paint();
  return { el: box, off: onInstallChange(paint) };
}

export function homeScreen(app: App): Screen {
  const today = safariDate();
  const game = app.savedGame(`safari:${today}`);
  const stats = getSafariStats();
  const unlimited = getUnlimited();
  const done = game?.phase === 'final';
  const inProgress = game && !done && (game.roundIndex > 0 || game.phase !== 'ready');
  const click = (fn: () => void) => () => {
    app.audio.unlock();
    app.audio.play('click');
    fn();
  };

  const countdown = h('strong', null, countdownTo());
  const timer = done ? window.setInterval(() => (countdown.textContent = countdownTo()), 1000) : 0;

  const todayAction = done
    ? h(
        'div',
        { class: 'stack center' },
        h('p', { class: 'today-score' }, h('span', { class: 'label' }, 'Today'), h('strong', null, `${totalScore(game!)}`)),
        h('button', { class: 'btn primary', type: 'button', autofocus: true, onclick: click(app.playToday) }, 'See today’s results'),
        h('p', { class: 'muted' }, 'Next safari in ', countdown),
      )
    : h(
        'button',
        { class: 'btn primary', type: 'button', autofocus: true, onclick: click(app.playToday) },
        inProgress ? `Continue · stop ${game!.roundIndex + 1} of ${game!.rounds.length}` : 'Start today’s safari',
      );

  const freeLeft = Math.max(0, FREE_UNLIMITED - unlimited.played);
  const unlimitedNote = unlimited.unlocked ? 'Unlocked' : freeLeft > 0 ? `${freeLeft} of ${FREE_UNLIMITED} free left` : 'Unlock to keep playing';

  const install = installBox();
  const logged = getJournal().size;
  const journalNote = logged ? `${logged} animal${logged === 1 ? '' : 's'} logged` : 'Every animal you find';

  const el = h(
    'main',
    { class: 'home' },
    h('div', { class: 'topbar' }, h('span'), app.soundToggle()),
    h('p', { class: 'label' }, `#${safariNumber(today)} · ${prettyDate(today)}`),
    h('h1', null, 'Daily Safari'),
    h(
      'p',
      { class: 'tagline' },
      `${SAFARI_ROUNDS} prompts · ${SAFARI_SECONDS} seconds · one animal each. The more obscure your answer, the more it scores.`,
    ),
    h('div', { class: 'menu' }, todayAction),
    howToPlay(stats.played === 0 && !inProgress && !done),
    h(
      'div',
      { class: 'modes' },
      h(
        'button',
        { class: 'mode', type: 'button', onclick: click(() => app.go('archive')) },
        h('span', { class: 'mode-title' }, 'Archive'),
        h('span', { class: 'mode-note' }, 'Play any past day'),
      ),
      h(
        'button',
        { class: 'mode', type: 'button', onclick: click(app.playUnlimited) },
        h('span', { class: 'mode-title' }, 'Unlimited'),
        h('span', { class: 'mode-note' }, unlimitedNote),
      ),
      h(
        'button',
        { class: 'mode wide', type: 'button', onclick: click(() => app.go('journal')) },
        h('span', { class: 'mode-title' }, 'Field Journal'),
        h('span', { class: 'mode-note' }, journalNote),
      ),
    ),
    lastWeek(today),
    stats.played > 0 &&
      h(
        'dl',
        { class: 'stats' },
        h('div', null, h('dt', null, 'Played'), h('dd', null, stats.played)),
        h('div', null, h('dt', null, 'Streak'), h('dd', null, stats.streak)),
        h('div', null, h('dt', null, 'Best streak'), h('dd', null, stats.bestStreak)),
        h('div', null, h('dt', null, 'Best score'), h('dd', null, stats.bestScore)),
      ),
    install.el,
    h(
      'section',
      { class: 'tier-legend', 'aria-label': 'Points per rarity' },
      TIERS.slice()
        .reverse()
        .map((t) => h('div', { class: 'row' }, tierBadge(t.tier), h('span', { class: 'pts' }, `${t.points} pts`))),
    ),
  );
  return {
    el,
    dispose: () => {
      window.clearInterval(timer);
      install.off();
    },
  };
}
