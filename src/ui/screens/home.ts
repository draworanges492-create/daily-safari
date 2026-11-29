import { FREE_UNLIMITED, SAFARI_ROUNDS, SAFARI_SECONDS, TIERS } from '../../game/config';
import { safariDate, totalScore } from '../../game/engine';
import { getSafariStats, getUnlimited } from '../../game/storage';
import type { App, Screen } from '../app';
import { countdownTo, prettyDate, tierBadge } from '../components';
import { h } from '../dom';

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

  const el = h(
    'main',
    { class: 'home' },
    h('div', { class: 'topbar' }, h('span'), app.soundToggle()),
    h('p', { class: 'label' }, prettyDate(today)),
    h('h1', null, 'Daily Safari'),
    h(
      'p',
      { class: 'tagline' },
      `${SAFARI_ROUNDS} prompts · ${SAFARI_SECONDS} seconds · one animal each. The more obscure your answer, the more it scores.`,
    ),
    h('div', { class: 'menu' }, todayAction),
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
    ),
    stats.played > 0 &&
      h(
        'dl',
        { class: 'stats' },
        h('div', null, h('dt', null, 'Played'), h('dd', null, stats.played)),
        h('div', null, h('dt', null, 'Streak'), h('dd', null, stats.streak)),
        h('div', null, h('dt', null, 'Best streak'), h('dd', null, stats.bestStreak)),
        h('div', null, h('dt', null, 'Best score'), h('dd', null, stats.bestScore)),
      ),
    h(
      'section',
      { class: 'tier-legend', 'aria-label': 'Points per rarity' },
      TIERS.slice()
        .reverse()
        .map((t) => h('div', { class: 'row' }, tierBadge(t.tier), h('span', { class: 'pts' }, `${t.points} pts`))),
    ),
  );
  return { el, dispose: () => window.clearInterval(timer) };
}
