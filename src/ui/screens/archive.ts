import { ARCHIVE_START } from '../../game/config';
import { safariDate, safariNumber, totalScore } from '../../game/engine';
import { getSafariResult, previousDate } from '../../game/storage';
import { UI_ICONS } from '../../theme/icons';
import type { App, Screen } from '../app';
import { h, svg } from '../dom';

/** Every day from yesterday back to ARCHIVE_START, newest first. */
export function archiveDates(today = safariDate()): string[] {
  const out: string[] = [];
  for (let d = previousDate(today); d >= ARCHIVE_START; d = previousDate(d)) out.push(d);
  return out;
}

const shortDate = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
};

export function archiveScreen(app: App): Screen {
  const dates = archiveDates();
  const rows = dates.map((date) => {
    const result = getSafariResult(date);
    const saved = result ? null : app.savedGame(`safari:${date}`);
    const status = result
      ? h('span', { class: 'arc-score' }, `${result.score} pts`)
      : saved && (saved.roundIndex > 0 || saved.phase !== 'ready')
        ? h('span', { class: 'arc-status' }, saved.phase === 'final' ? `${totalScore(saved)} pts` : `Stop ${saved.roundIndex + 1} of 7`)
        : h('span', { class: 'arc-status play' }, 'Play');
    return h(
      'li',
      null,
      h(
        'button',
        { type: 'button', class: result ? 'done' : '', onclick: () => { app.audio.play('click'); app.playArchive(date); } },
        h('span', { class: 'arc-date' }, h('span', { class: 'arc-num' }, `#${safariNumber(date)}`), shortDate(date)),
        status,
      ),
    );
  });
  const played = dates.filter((d) => getSafariResult(d)).length;

  const el = h(
    'main',
    null,
    h(
      'div',
      { class: 'topbar' },
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Home', onclick: () => app.go('home') }, svg(UI_ICONS.back)),
      h('span', { class: 'label' }, 'Archive'),
      app.soundToggle(),
    ),
    h(
      'section',
      { class: 'center archive-head' },
      h('h2', null, 'Past safaris'),
      h('p', { class: 'muted' }, `Every day’s safari, with the same prompts everyone had. ${played} of ${dates.length} played. Archive games don’t count towards your streak.`),
    ),
    dates.length
      ? h('ul', { class: 'archive' }, rows)
      : h('p', { class: 'muted center' }, 'The archive fills up from tomorrow.'),
  );
  return { el };
}
