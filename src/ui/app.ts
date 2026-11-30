import { track } from '../analytics';
import { AudioEngine } from '../audio/audio';
import { FREE_UNLIMITED, PAYWALL } from '../game/config';
import { gameData, type GameData } from '../game/data';
import { createSafari, createUnlimited, gameId, safariDate, type GameState } from '../game/engine';
import {
  currentGameId,
  getJournal,
  getSoundEnabled,
  getUnlimited,
  loadGameState,
  saveGameState,
  saveUnlimited,
  setSoundEnabled,
} from '../game/storage';
import { jungleScenery } from '../theme/decor';
import { UI_ICONS } from '../theme/icons';
import { clear, h, svg } from './dom';
import { archiveScreen } from './screens/archive';
import { gameScreen } from './screens/game';
import { homeScreen } from './screens/home';
import { journalScreen } from './screens/journal';
import { paywallScreen } from './screens/paywall';

export type Route = 'home' | 'game' | 'archive' | 'paywall' | 'journal';

export interface Screen {
  el: HTMLElement;
  dispose?: () => void;
}

/** Shared context handed to every screen. */
export interface App {
  data: GameData;
  audio: AudioEngine;
  game: GameState | null;
  /** Journal as it was when the current game started (for autocomplete). */
  journalAtStart: Set<string>;
  go(route: Route): void;
  setGame(state: GameState | null, opts?: { rerender?: boolean }): void;
  /** Open today's safari (resuming it if started). */
  playToday(): void;
  /** Open a past day's safari from the archive (resuming it if started). */
  playArchive(date: string): void;
  /** Start a new unlimited safari, or show the paywall when the free ones are used. */
  playUnlimited(): void;
  /** A saved game, if it still fits the current data. */
  savedGame(id: string): GameState | null;
  soundToggle(): HTMLElement;
}

/** Saved games are only resumable if the prompts and animals they reference still exist. */
function usable(data: GameData, s: GameState | null): s is GameState {
  return (
    s?.version === 3 &&
    s.rounds.every((r) => data.promptById.has(r.promptId)) &&
    s.rounds.every((r) => r.answers.every((a) => data.byId.has(a.animalId)))
  );
}

/** The payment page sends players back with #unlocked=<code>. */
function checkUnlockReturn(): void {
  const match = /[#&]unlocked=([^&]+)/.exec(window.location.hash);
  if (!match) return;
  if (decodeURIComponent(match[1]) === PAYWALL.unlockCode) {
    saveUnlimited({ ...getUnlimited(), unlocked: true });
    track('unlimited-unlocked');
  }
  history.replaceState(null, '', window.location.pathname + window.location.search);
}

export function startApp(root: HTMLElement): void {
  document.body.prepend(jungleScenery());
  checkUnlockReturn();

  const audio = new AudioEngine(getSoundEnabled());
  // Browsers only allow audio after a gesture.
  const unlock = () => audio.unlock();
  window.addEventListener('pointerdown', unlock, { capture: true });
  window.addEventListener('keydown', unlock, { capture: true });

  let current: Screen | null = null;
  let route: Route = 'home';
  const soundButtons = new Set<HTMLButtonElement>();
  const data = gameData();

  const savedGame = (id: string): GameState | null => {
    const s = loadGameState<GameState>(id);
    return usable(data, s) ? s : null;
  };

  // Come back to the game that was open, unless it is yesterday's "today".
  const lastId = currentGameId();
  let initial = lastId ? savedGame(lastId) : null;
  if (initial?.config.mode === 'daily' && initial.config.date !== safariDate()) initial = null;

  const open = (state: GameState) => {
    app.journalAtStart = getJournal();
    app.setGame(state, { rerender: false });
    app.go('game');
  };

  const app: App = {
    data,
    audio,
    game: initial,
    journalAtStart: getJournal(),
    savedGame,
    go(next) {
      route = next;
      render();
    },
    setGame(state, opts = {}) {
      const phaseChanged = state?.phase !== app.game?.phase || state?.roundIndex !== app.game?.roundIndex;
      app.game = state;
      if (state) saveGameState(gameId(state), state);
      if (opts.rerender ?? phaseChanged) render();
    },
    playToday() {
      const today = safariDate();
      const saved = savedGame(`safari:${today}`);
      if (!saved) track('safari-start-daily');
      open(saved ?? createSafari(data, today, 'daily'));
    },
    playArchive(date) {
      const saved = savedGame(`safari:${date}`);
      if (!saved) track('safari-start-archive');
      open(saved ?? createSafari(data, date, 'archive'));
    },
    playUnlimited() {
      const u = getUnlimited();
      // An unlimited safari that isn't finished yet is resumed, not counted again.
      const resume = app.game?.config.mode === 'unlimited' && app.game.phase !== 'final' ? app.game : null;
      if (resume) return open(resume);
      if (!u.unlocked && u.played >= FREE_UNLIMITED) {
        track('paywall-shown');
        return app.go('paywall');
      }
      saveUnlimited({ ...u, played: u.played + 1 });
      track('safari-start-unlimited');
      const nonce = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      open(createUnlimited(data, safariDate(), nonce));
    },
    soundToggle() {
      const btn = h('button', { class: 'sound-btn', type: 'button', title: 'Mute or unmute (M)' }) as HTMLButtonElement;
      soundButtons.add(btn);
      paintSound(btn);
      btn.addEventListener('click', toggleSound);
      return btn;
    },
  };

  function toggleSound() {
    audio.unlock();
    audio.setEnabled(!audio.isEnabled);
    setSoundEnabled(audio.isEnabled);
    soundButtons.forEach(paintSound);
    audio.play('click');
  }

  // M mutes or unmutes anywhere, except while typing an answer.
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'm' || e.metaKey || e.ctrlKey || e.altKey) return;
    if ((e.target as HTMLElement | null)?.closest('input, textarea, [contenteditable]')) return;
    toggleSound();
  });

  function paintSound(btn: HTMLButtonElement) {
    if (!btn.isConnected && current) soundButtons.delete(btn);
    const on = audio.isEnabled;
    clear(btn);
    btn.append(svg(on ? UI_ICONS.soundOn : UI_ICONS.soundOff), h('span', null, on ? 'Sound on' : 'Muted'));
    btn.classList.toggle('muted', !on);
    btn.setAttribute('aria-label', on ? 'Sound on — tap to mute' : 'Muted — tap to turn sound on');
    btn.setAttribute('aria-pressed', String(on));
  }

  function render() {
    current?.dispose?.();
    soundButtons.clear();
    clear(root);
    const playing = route === 'game' && app.game?.phase === 'playing';
    document.body.classList.toggle('in-round', playing);
    current =
      route === 'game' && app.game
        ? gameScreen(app)
        : route === 'archive'
          ? archiveScreen(app)
          : route === 'paywall'
            ? paywallScreen(app)
            : route === 'journal'
              ? journalScreen(app)
              : homeScreen(app);
    current.el.classList.add('screen');
    root.append(current.el);
    audio.setMood(playing ? 'round' : 'menu');
    window.scrollTo(0, 0);
    current.el.querySelector<HTMLElement>('[autofocus]')?.focus({ preventScroll: true });
  }

  render();
  // Build the spelling index in the background so the first answer is instant
  // (it covers 10k+ names and takes a moment on slower phones).
  const warm = () => void data.resolver;
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(warm, { timeout: 1500 });
  else window.setTimeout(warm, 400);
}
