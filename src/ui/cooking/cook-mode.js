/** One step at a time in large type, with timers, ending with an egg in the nest. */
import { recipeById } from '../../domain/catalog.js';
import { logMeal, mealCookedNow, totalSaved } from '../../domain/pantry.js';
import { fillDinners } from '../../domain/planner.js';
import { leftoverDinners } from '../../domain/scaling.js';
import { nightForLeftovers } from '../../domain/schedule.js';
import { PASTEURIZED, temperaturesFor } from '../../domain/temperatures.js';
import { nightLabel, today } from '../../lib/dates.js';
import { $, closeDialog, dialogs, openDialog, render } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { dollars, listWords } from '../../lib/text.js';
import { household, markUndo, sideStorage } from '../../state/store.js';
import { conflictFlag, labelNote, progressBar, servings } from '../components.js';
import { on } from '../events.js';
import { nestPicture } from '../nest-picture.js';
import { refresh } from '../screen.js';
import { closeSheet } from '../sheet.js';
import { hasTimers, refreshTimers, watchTimers } from './timers.js';
import { keepAwake, mayDim, watchRefusal } from './wake-lock.js';

const { cook } = dialogs;
const STORAGE_NAME = 'cooking';
/** Closing by mistake is harmless: within this time a recipe opens at the step it was on. */
const RESUME_WITHIN_MS = 4 * 60 * 60 * 1000;

/** @type {{ recipeId: string, step: number } | null} */
let cooking = null;

const updateWakeLock = () => keepAwake((cook.open && cooking !== null) || hasTimers());

const DURATION =
  /(\d+)(?:\s*[–-]\s*(\d+))?\s*(minutes?|mins?|hours?|seconds?)\b(?:\s+(?:and\s+)?(\d+)\s*(minutes?|mins?)\b)?/gi;

/** Timers for the times a step mentions, such as "1 hour and 30 minutes". */
function timersFor(step) {
  return [...step.matchAll(DURATION)].map(([, count, , unit, extraCount, extraUnit]) => {
    let secondsPerUnit = 60;
    if (/hour/i.test(unit)) secondsPerUnit = 3600;
    else if (/sec/i.test(unit)) secondsPerUnit = 1;
    return {
      seconds: count * secondsPerUnit + (extraCount ?? 0) * 60,
      label: [count, unit, extraCount, extraUnit].filter(Boolean).join(' '),
    };
  });
}

function temperatureLine(recipe) {
  const targets = temperaturesFor(recipe)
    .filter(({ target }) => target !== PASTEURIZED)
    .map(({ item, target }) => `${item} ${target}`);
  return (
    targets.length > 0 && html`<p class="safety-note"><b>Cook to:</b> ${targets.join('. ')}.</p>`
  );
}

/** What to have ready, shown with the first step. */
function preparations(recipe) {
  const ingredients = recipe.ingredients.map(({ label, measure }) =>
    /taste/.test(measure) ? label.toLowerCase() : `${label.toLowerCase()} (${measure})`,
  );
  const { avoid, alsoAvoid } = household();
  return html`
    <p class="muted">Get out: ${listWords(ingredients)}</p>
    ${(avoid.length > 0 || alsoAvoid) && labelNote(recipe)}
  `;
}

function stepView() {
  const recipe = recipeById(cooking.recipeId);
  const { step } = cooking;
  const text = recipe.steps[step];
  const isFirst = step === 0;
  const isLast = step === recipe.steps.length - 1;
  return html`
    <div class="full-screen">
      <div class="row">
        ${progressBar(recipe.steps.length, step)}
        <button class="icon-button" data-click="stop-cooking" aria-label="Stop cooking">×</button>
      </div>
      <div class="cook-step">
        ${isFirst && conflictFlag(recipe)}
        <p class="cook-step__text">${text}</p>
        ${temperatureLine(recipe)}
        ${timersFor(text).map(
          ({ seconds, label }) =>
            html`<div><button class="button button--secondary" data-click="start-timer" data-seconds="${seconds}"
              data-label="${recipe.name}, step ${step + 1}">Start ${label} timer</button></div>`,
        )}
        ${isFirst && preparations(recipe)}
      </div>
      <div class="stack stack--tight">
        <div id="timer-slot"></div>
        <p class="muted small" id="dim-note" ${mayDim() ? '' : 'hidden'}>
          This screen may dim while you cook. Timers ring only while DarsNest is open on screen.
        </p>
        <div class="row">
          ${!isFirst && html`<button class="button button--secondary" data-click="previous-step">Back</button>`}
          <button class="button grow" data-click="next-step">${isLast ? 'It’s on the table' : 'Next step'}</button>
        </div>
      </div>
    </div>
  `;
}

function showStep() {
  sideStorage.set(STORAGE_NAME, { ...cooking, savedAt: Date.now() });
  render(cook, stepView());
  cook.scrollTop = 0;
  refreshTimers();
  updateWakeLock();
}

function startCooking(recipeId) {
  const last = sideStorage.get(STORAGE_NAME);
  const canResume =
    last?.recipeId === recipeId &&
    Date.now() - last.savedAt < RESUME_WITHIN_MS &&
    last.step < recipeById(recipeId).steps.length;
  cooking = { recipeId, step: canResume ? last.step : 0 };
  closeSheet();
  openDialog(cook);
  showStep();
}

function leftoversNote(recipe, meal) {
  const count = recipe.servingsMade - recipe.servingsEaten;
  if (count <= 0) return '';
  const night =
    meal === 'dinner' && leftoverDinners(recipe) > 0 && nightForLeftovers(today(), recipe.id);
  return html`
    <p>${servings(count)} left over.${!night && ' Eat within 3 days.'}</p>
    ${
      night &&
      html`<button class="button button--secondary" data-click="plan-leftovers" data-recipe="${recipe.id}" data-date="${today()}">
        Eat the rest ${nightLabel(night)}
      </button>`
    }
  `;
}

const finishedView = ({ recipe, sides, meal, saved }) => {
  const dishes = [recipe, ...sides];
  const restaurantCost = dishes.reduce((sum, dish) => sum + Math.round(dish.restaurantCost), 0);
  return html`
    <div class="full-screen">
      <div class="finished">
        <div class="finished__nest">${nestPicture({ isDropping: true })}</div>
        <h1>${dollars(saved)} in the nest</h1>
        <p class="muted">
          ${listWords(dishes.map(({ name }) => name))} would have been about ${dollars(restaurantCost)}
          out. You have kept ${dollars(totalSaved())} so far, and what you used is off the pantry list.
        </p>
        ${leftoversNote(recipe, meal)}
      </div>
      <div class="row">
        <button class="button grow" data-click="stop-cooking">Enjoy ${meal === 'extra' ? 'it' : meal}</button>
        <button class="button button--secondary" data-click="undo">Undo</button>
      </div>
    </div>
  `;
};

function finishCooking() {
  const recipe = recipeById(cooking.recipeId);
  const meal = mealCookedNow(recipe);
  const before = totalSaved();
  markUndo();
  const sides = logMeal(recipe, today(), meal);
  const saved = totalSaved() - before;
  cooking = null;
  sideStorage.set(STORAGE_NAME, null);
  fillDinners();
  refresh({ toTop: true });
  render(cook, finishedView({ recipe, sides, meal, saved }));
  refreshTimers();
  updateWakeLock();
}

on('click', {
  'start-cooking': ({ recipe }) => startCooking(recipe),
  'next-step'() {
    if (cooking.step < recipeById(cooking.recipeId).steps.length - 1) {
      cooking.step += 1;
      showStep();
    } else {
      finishCooking();
    }
  },
  'previous-step'() {
    cooking.step -= 1;
    showStep();
  },
  'stop-cooking': () => closeDialog(cook),
});

cook.addEventListener('close', () => {
  cooking = null;
  refreshTimers();
  updateWakeLock();
});
dialogs.sheet.addEventListener('close', refreshTimers);
watchTimers(updateWakeLock);
watchRefusal((isRefused) => {
  const note = $('#dim-note');
  if (note) note.hidden = !isRefused;
});

/** Picks up timers that were running before a reload. */
export const resumeTimers = () => {
  refreshTimers();
  updateWakeLock();
};
