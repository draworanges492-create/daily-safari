import { ANIMAL_CLASSES, type Animal, type AnimalClass, type TierNumber } from '../../data/types';
import { ACHIEVEMENTS, getAchievements, getLegendaryCount } from '../../game/achievements';
import { tierDef } from '../../game/config';
import { getJournal } from '../../game/storage';
import { UI_ICONS } from '../../theme/icons';
import { normalize } from '../../validation/normalize';
import type { App, Screen } from '../app';
import { tierBadge } from '../components';
import { h, svg } from '../dom';

const CLASS_LABEL: Record<AnimalClass, string> = {
  mammal: 'Mammals',
  bird: 'Birds',
  reptile: 'Reptiles',
  amphibian: 'Amphibians',
  fish: 'Fish',
  insect: 'Insects',
  arachnid: 'Arachnids',
  mollusc: 'Molluscs',
  crustacean: 'Crustaceans',
  'marine-invertebrate': 'Sea invertebrates',
  'other-invertebrate': 'Other invertebrates',
};

const PAGE = 80;

/** Every animal this device has had accepted, rarest first, by class. */
export function journalScreen(app: App): Screen {
  const found = [...getJournal()]
    .map((id) => app.data.byId.get(id))
    .filter((a): a is Animal => !!a)
    .sort((a, b) => b.tier - a.tier || a.popularity - b.popularity || a.name.localeCompare(b.name));
  const total = app.data.animals.length;
  let filter: AnimalClass | 'all' = 'all';
  let query = '';
  let shown = PAGE;

  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Filter by kind of animal' });
  const list = h('ul', { class: 'missed journal-list' });
  const status = h('p', { class: 'label dim' });
  const more = h('button', { class: 'btn ghost small', type: 'button', onclick: () => { shown += PAGE * 3; paint(); } }, 'Show more');
  const search = h('input', { class: 'search', type: 'search', placeholder: 'Search your journal…', 'aria-label': 'Search your journal' }) as HTMLInputElement;
  search.addEventListener('input', () => { query = normalize(search.value); shown = PAGE; paint(); });

  const chip = (label: string, count: number, value: AnimalClass | 'all') => {
    const b = h('button', { type: 'button', class: 'chip' }, label, h('span', { class: 'n' }, String(count))) as HTMLButtonElement;
    b.dataset.value = value;
    b.addEventListener('click', () => { filter = value; shown = PAGE; paint(); });
    return b;
  };
  chips.append(
    chip('All', found.length, 'all'),
    ...ANIMAL_CLASSES.map((c) => [c, found.filter((a) => a.class === c).length] as const)
      .filter(([, n]) => n > 0)
      .map(([c, n]) => chip(CLASS_LABEL[c], n, c)),
  );

  function paint() {
    for (const b of chips.querySelectorAll<HTMLButtonElement>('.chip')) b.setAttribute('aria-pressed', String(b.dataset.value === filter));
    const matches = found.filter((a) => (filter === 'all' || a.class === filter) && (!query || normalize(a.name).includes(query)));
    list.replaceChildren(
      ...matches.slice(0, shown).map((a) => h('li', null, h('span', null, a.name), tierBadge(a.tier))),
    );
    status.textContent = `${Math.min(shown, matches.length)} of ${matches.length}`;
    more.hidden = matches.length <= shown;
  }
  paint();

  // How many of each overall rarity you've logged.
  const byTier = ([5, 4, 3, 2, 1] as TierNumber[]).map((t) =>
    h('div', null, h('dt', null, tierDef(t).name), h('dd', null, found.filter((a) => a.tier === t).length)),
  );

  const earned = getAchievements();
  const achievements = h(
    'section',
    { class: 'achievements', 'aria-label': 'Achievements' },
    h(
      'div',
      { class: 'section-title' },
      h('span', { class: 'label' }, 'Achievements'),
      h('span', { class: 'label dim' }, `${ACHIEVEMENTS.filter((a) => earned[a.id]).length} of ${ACHIEVEMENTS.length} · ${getLegendaryCount()} Legendary found`),
    ),
    h(
      'ul',
      { class: 'ach-grid' },
      ACHIEVEMENTS.map((a) =>
        h(
          'li',
          { class: earned[a.id] ? 'got' : 'locked', title: earned[a.id] ? `Earned ${earned[a.id]}` : 'Not earned yet' },
          h('strong', null, a.name),
          h('span', null, a.description),
        ),
      ),
    ),
  );

  const el = h(
    'main',
    null,
    h(
      'div',
      { class: 'topbar' },
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Home', onclick: () => app.go('home') }, svg(UI_ICONS.back)),
      h('span', { class: 'label' }, 'Field Journal'),
      app.soundToggle(),
    ),
    h(
      'section',
      { class: 'center archive-head' },
      h('h2', null, `${found.length.toLocaleString()} animals logged`),
      h(
        'p',
        { class: 'muted' },
        `Every animal you’ve had accepted, out of ${total.toLocaleString()} in the game. Rarity here is how well known the animal is overall.`,
      ),
    ),
    found.length
      ? h(
          'div',
          null,
          h('dl', { class: 'stats tiers5' }, byTier),
          achievements,
          h('div', { class: 'missed-wrap journal-wrap' }, chips, search, list, h('div', { class: 'row spread' }, status, more)),
        )
      : h('div', null, h('p', { class: 'muted center' }, 'Play a safari and every animal you name lands here.'), achievements),
  );
  return { el };
}
