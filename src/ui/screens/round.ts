import type { Animal } from '../../data/types';
import { track } from '../../analytics';
import { TIMER_WARNING_SECONDS } from '../../game/config';
import {
  chooseOption,
  currentRound,
  endRound,
  remainingMs,
  submitResolution,
  totalScore,
  type Feedback,
  type GameState,
} from '../../game/engine';
import { normalize } from '../../validation/normalize';
import { logUnverified } from '../../validation/unverified';
import type { App, Screen } from '../app';
import { tierBadge } from '../components';
import { h } from '../dom';

const MAX_SUGGESTIONS = 5;

/** Only plain words are sent as reports: no numbers, links or long text. */
const reportable = (normalized: string) => /^[a-z][a-z' -]{2,39}$/.test(normalized);

/**
 * Autocomplete only draws on the player's Field Journal (animals this device
 * has logged in earlier safaris), so it can never reveal an animal the player
 * hasn't named before — it only saves typing/spelling on familiar ones.
 */
function buildSuggester(app: App) {
  const entries = [...app.journalAtStart]
    .map((id) => app.data.byId.get(id))
    .filter((a): a is Animal => !!a)
    .map((a) => ({ animal: a, key: normalize(a.name) }));
  return (query: string): Animal[] => {
    const q = normalize(query);
    if (q.length < 2) return [];
    return entries
      .filter((e) => e.key.startsWith(q) || e.key.split(' ').some((w) => w.startsWith(q)))
      .sort((a, b) => Number(!a.key.startsWith(q)) - Number(!b.key.startsWith(q)) || a.key.localeCompare(b.key))
      .slice(0, MAX_SUGGESTIONS)
      .map((e) => e.animal);
  };
}

/**
 * One stop of the safari: a prompt, a timer and ONE answer. A valid animal
 * (or a real animal that doesn't fit) ends the stop at once.
 */
export function roundScreen(app: App, onStopOver: () => void): Screen {
  let state = app.game as GameState;
  const data = app.data;
  const prompt = data.promptById.get(currentRound(state).promptId)!;
  const suggest = buildSuggester(app);
  let over = false;
  let lastWholeSecond = Infinity;
  let suggestions: Animal[] = [];
  let highlighted = -1;

  const fill = h('div', { class: 'fill' });
  const secs = h('span', { class: 'secs' });
  const timer = h('div', { class: 'timer', role: 'timer', 'aria-label': 'Time remaining' }, h('div', { class: 'bar' }, fill), secs);
  const input = h('input', {
    type: 'text',
    autocomplete: 'off',
    autocapitalize: 'off',
    spellcheck: false,
    enterKeyHint: 'done',
    placeholder: 'One animal…',
    'aria-label': 'Your answer',
    role: 'combobox',
    'aria-autocomplete': 'list',
    'aria-expanded': 'false',
    'aria-controls': 'suggest-list',
    autofocus: true,
  }) as HTMLInputElement;
  const suggestList = h('ul', { class: 'suggest', id: 'suggest-list', role: 'listbox', hidden: true });
  const feedback = h('div', { class: 'feedback', 'aria-live': 'polite' });

  const form = h('form', { onsubmit: (e: Event) => { e.preventDefault(); submit(); } }, input);

  const el = h(
    'main',
    { class: 'stop' },
    h(
      'div',
      { class: 'hud' },
      h('span', { class: 'label' }, `Stop ${state.roundIndex + 1} / ${state.rounds.length}`),
      h('span', { class: 'label' }, `${totalScore(state)} pts`),
      app.soundToggle(),
    ),
    h('p', { class: 'prompt' }, prompt.text),
    timer,
    h('div', { class: 'entry' }, form, suggestList),
    h('p', { class: 'hint' }, 'The first animal that fits is your answer. Rarer animals score more.'),
    feedback,
    h('div', { class: 'row end' }, h('button', { class: 'btn ghost small', type: 'button', onclick: () => finish(null) }, 'Skip stop')),
  );

  function apply(result: { state: GameState; feedback: Feedback }) {
    state = result.state;
    app.setGame(state, { rerender: false });
    showFeedback(result.feedback);
    if (state.phase === 'round-results') finish(result.feedback);
  }

  function submit(text = input.value) {
    if (over || !text.trim()) return;
    hideSuggestions();
    const resolution = data.resolver.resolve(text);
    if (resolution.kind === 'unknown') logUnverified(resolution.normalized, prompt.id);
    apply(submitResolution(state, resolution, data));
    if (!over) {
      input.value = '';
      input.focus();
    }
  }

  function choose(animalId: string, typed: string) {
    if (over) return;
    apply(chooseOption(state, animalId, typed, data));
  }

  function msg(kind: 'good' | 'warn' | 'bad' | 'info', ...content: (string | Node)[]) {
    return h('span', { class: `msg ${kind}` }, ...content);
  }

  /**
   * Lets players flag an answer they think should count. Reports arrive as
   * GoatCounter events ("report-fits/<prompt>/<animal>", "report-missing/<name>"),
   * so the most disputed answers can be fixed in the data.
   */
  function reportButton(label: string, event: string): HTMLElement {
    const btn = h('button', { class: 'chip-btn report-btn', type: 'button' }, label) as HTMLButtonElement;
    btn.addEventListener('click', () => {
      track(event);
      btn.replaceWith(h('span', { class: 'report-done' }, 'Thanks, we’ll take a look.'));
      input.focus();
    });
    return btn;
  }

  function showFeedback(f: Feedback) {
    const name = (id: string) => data.byId.get(id)!.name;
    switch (f.type) {
      case 'accepted':
        app.audio.play('accept', f.answer.tier);
        break;
      case 'wrong-prompt':
        feedback.replaceChildren(
          msg('warn', `${name(f.animalId)} doesn’t fit this prompt. Try another.`),
          reportButton('It does fit', `report-fits/${prompt.id}/${f.animalId}`),
        );
        app.audio.play('wrong');
        break;
      case 'generic':
        feedback.replaceChildren(
          msg('warn', f.category === 'animal' ? 'Too general. Name a specific animal.' : `Too general. Name a specific kind of ${f.category}.`),
        );
        app.audio.play('duplicate');
        break;
      case 'unknown':
        feedback.replaceChildren(
          msg('bad', 'Not in our animal list. Try again.'),
          ...(reportable(f.normalized) ? [reportButton('It’s a real animal', `report-missing/${f.normalized.replace(/ /g, '-')}`)] : []),
        );
        app.audio.play('unknown');
        break;
      case 'ambiguous': {
        const names = f.options.map((id) => name(id).toLowerCase());
        const question = `Did you mean ${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}?`;
        feedback.replaceChildren(
          msg('info', question),
          ...f.options.map((id) => h('button', { class: 'chip-btn', type: 'button', onclick: () => choose(id, f.typed) }, name(id))),
        );
        app.audio.play('question');
        break;
      }
      default:
        break;
    }
  }

  // Autocomplete -------------------------------------------------------------
  function renderSuggestions() {
    suggestions = suggest(input.value);
    highlighted = -1;
    paintSuggestions();
  }
  function paintSuggestions() {
    suggestList.hidden = suggestions.length === 0;
    input.setAttribute('aria-expanded', String(!suggestList.hidden));
    suggestList.replaceChildren(
      ...suggestions.map((a, i) =>
        h(
          'li',
          {
            role: 'option',
            id: `sugg-${i}`,
            'aria-selected': String(i === highlighted),
            onmousedown: (e: Event) => { e.preventDefault(); submit(a.name); },
          },
          a.name,
          h('small', null, 'from your journal'),
        ),
      ),
    );
    if (highlighted >= 0) input.setAttribute('aria-activedescendant', `sugg-${highlighted}`);
    else input.removeAttribute('aria-activedescendant');
  }
  function hideSuggestions() {
    suggestions = [];
    paintSuggestions();
  }
  input.addEventListener('input', renderSuggestions);
  input.addEventListener('blur', () => window.setTimeout(hideSuggestions, 120));
  input.addEventListener('keydown', (e) => {
    if (!suggestions.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const last = suggestions.length - 1;
      if (e.key === 'ArrowDown') highlighted = highlighted >= last ? -1 : highlighted + 1;
      else highlighted = highlighted <= -1 ? last : highlighted - 1;
      paintSuggestions();
    } else if (e.key === 'Tab' && highlighted >= 0) {
      e.preventDefault();
      input.value = suggestions[highlighted].name;
      hideSuggestions();
    } else if (e.key === 'Enter' && highlighted >= 0) {
      e.preventDefault();
      submit(suggestions[highlighted].name);
    } else if (e.key === 'Escape') {
      hideSuggestions();
    }
  });

  // Timer --------------------------------------------------------------------
  function tick() {
    const ms = remainingMs(state, Date.now());
    fill.style.transform = `scaleX(${ms / (state.config.secondsPerRound * 1000)})`;
    const whole = Math.ceil(ms / 1000);
    secs.textContent = String(whole);
    const warn = whole <= TIMER_WARNING_SECONDS;
    timer.classList.toggle('warn', warn);
    if (warn && whole < lastWholeSecond && whole > 0) app.audio.play('tick');
    lastWholeSecond = whole;
    if (ms <= 0) finish(null);
  }
  const interval = window.setInterval(tick, 100);

  /** End the stop: show what was locked in for a moment, then move on. */
  function finish(f: Feedback | null) {
    if (over) return;
    over = true;
    window.clearInterval(interval);
    input.disabled = true;
    hideSuggestions();
    if (state.phase === 'playing') {
      state = endRound(state, Date.now());
      app.setGame(state, { rerender: false });
      app.audio.play('timeup');
    }
    let card: HTMLElement;
    if (f?.type === 'accepted') {
      const a = data.byId.get(f.answer.animalId)!;
      card = h(
        'div',
        { class: 'reveal' },
        h('p', { class: 'label' }, f.via === 'corrected' ? `Counted as ${a.name}` : 'Locked in'),
        h('p', { class: 'reveal-name' }, a.name),
        h('div', { class: 'row center' }, tierBadge(f.answer.tier, 'lg'), h('span', { class: 'reveal-pts' }, `+${f.answer.points}`)),
      );
    } else {
      card = h('div', { class: 'reveal' }, h('p', { class: 'reveal-name' }, 'Time’s up'), h('p', { class: 'reveal-pts muted' }, '0 pts'));
    }
    el.append(h('div', { class: 'banner', role: 'status' }, card));
    window.setTimeout(onStopOver, 1300);
  }

  tick();
  return { el, dispose: () => window.clearInterval(interval) };
}
