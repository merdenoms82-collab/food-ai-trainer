/**
 * Kitchen timers. They belong to the device rather than to the step on screen, so they run
 * until they are stopped, also after a reload.
 */
import { $, dialogs, render } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { sideStorage } from '../../state/store.js';
import { on } from '../events.js';
import { prepareSound, ring } from './alarm.js';

const STORAGE_NAME = 'timers';
const TICK_MS = 400;
const RING_EVERY_MS = 1900;
const RING_FOR_MS = 2 * 60 * 1000;
/** A timer that ended longer ago than this is not worth bringing back. */
const FORGET_AFTER_MS = 60 * 60 * 1000;

/** @type {{ id: string, endsAt: number, label: string }[]} */
let timers = (sideStorage.get(STORAGE_NAME) ?? []).filter(
  ({ endsAt }) => endsAt > Date.now() - FORGET_AFTER_MS,
);
let interval;
let lastRing = 0;
let shownState = '';
let onChange = () => {};

const bar = document.createElement('div');
bar.className = 'timers';
bar.setAttribute('role', 'group');
bar.setAttribute('aria-label', 'Timers');

export const hasTimers = () => timers.length > 0;
/** @param {() => void} listener Called when timers start and when the last one stops */
export const watchTimers = (listener) => {
  onChange = listener;
};

const hasEnded = ({ endsAt }) => endsAt <= Date.now();
const twoDigits = (value) => String(value).padStart(2, '0');

function timeLeft({ endsAt }) {
  const seconds = Math.ceil((endsAt - Date.now()) / 1000);
  if (seconds <= 0) return 'Time’s up';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = twoDigits(seconds % 60);
  return hours ? `${hours}:${twoDigits(minutes)}:${rest}` : `${minutes}:${rest}`;
}

const timerRow = (timer) => html`
  <div class="timer ${hasEnded(timer) ? 'has-ended' : ''}">
    <span><b data-timer="${timer.id}">${timeLeft(timer)}</b><span class="small">${timer.label}</span></span>
    <button class="button button--secondary" data-click="stop-timer" data-id="${timer.id}" aria-label="Stop the ${timer.label} timer">
      ${hasEnded(timer) ? 'OK' : 'Stop'}
    </button>
  </div>
`;

/** Open dialogs cover the page, so the bar moves into cook mode while that is open. */
function placeBar() {
  if (dialogs.cook.open) {
    ($('#timer-slot') ?? dialogs.cook).append(bar);
  } else if (!$('dialog[open]')) {
    document.body.append(bar);
  }
}

export function refreshTimers() {
  const slot = $('#timer-slot');
  const isMisplaced = dialogs.cook.open
    ? slot && bar.parentNode !== slot
    : bar.parentNode !== document.body;
  if (isMisplaced) placeBar();

  const state = timers.map((timer) => `${timer.id}${hasEnded(timer)}`).join();
  if (state !== shownState) {
    shownState = state;
    render(bar, html`${timers.map(timerRow)}`);
    document.body.classList.toggle('has-timers', hasTimers());
  }
  for (const timer of timers) {
    const clock = $(`[data-timer="${timer.id}"]`, bar);
    const text = timeLeft(timer);
    if (clock.textContent !== text) clock.textContent = text;
  }

  const now = Date.now();
  const isRinging = timers.some((timer) => hasEnded(timer) && now - timer.endsAt < RING_FOR_MS);
  if (isRinging && now - lastRing > RING_EVERY_MS) {
    lastRing = now;
    ring();
  }

  if (hasTimers()) {
    interval ??= setInterval(refreshTimers, TICK_MS);
  } else {
    clearInterval(interval);
    interval = undefined;
  }
}

function changeTimers(next) {
  timers = next;
  sideStorage.set(STORAGE_NAME, hasTimers() ? timers : null);
  refreshTimers();
  onChange();
}

on('click', {
  'start-timer'({ seconds, label }) {
    prepareSound();
    const id = `${Date.now().toString(36)}${timers.length}`;
    changeTimers([...timers, { id, endsAt: Date.now() + Number(seconds) * 1000, label }]);
  },
  'stop-timer': ({ id }) => changeTimers(timers.filter((timer) => timer.id !== id)),
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') refreshTimers();
});
