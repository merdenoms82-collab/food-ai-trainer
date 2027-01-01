import { foodTitle, recipeById, usesFood } from '../../domain/catalog.js';
import { expiredItems, foodsInRecipes, removeExpired } from '../../domain/pantry.js';
import { totalSaved } from '../../domain/savings.js';
import { isDone, planPrep, prepDate } from '../../domain/prep-day.js';
import { pickAnotherDinner } from '../../domain/planner.js';
import {
  DAY_MEALS,
  cookedEntry,
  isEatingOut,
  isTooLateFor,
  leftoverRecipe,
  plannedId,
  upcomingMeals,
} from '../../domain/schedule.js';
import { assess, planShopping, USE_SOON_DAYS } from '../../domain/shopping.js';
import {
  byUseBy,
  daysFromToday,
  daysLeft,
  mealDayLabel,
  shortDayLabel,
  today,
  useByLabel,
  weekAhead,
  weekdayName,
} from '../../lib/dates.js';
import { html } from '../../lib/html.js';
import { capitalize, countOf, dollars, listWords, peopleCount } from '../../lib/text.js';
import { markUndo, store } from '../../state/store.js';
import {
  conflictFlag,
  conflictNote,
  costEach,
  emptyPlate,
  lateNote,
  mealRow,
  plate,
  reasonFor,
  selectOptions,
  sidesLine,
  things,
  timeLine,
} from '../components.js';
import { on } from '../events.js';
import { isShowing, refresh } from '../screen.js';
import { toast } from '../toast.js';

const PICK_MODES = [
  ['best', 'best overall fit'],
  ['use', 'what to use up'],
  ['none', 'nothing to buy'],
  ['save', 'cheapest to make'],
];

/* The dinner itself. It is cooked, leftovers, planned or open. */

const cookedDinner = (recipe, entry) => html`
  <h1>${recipe.name}</h1>
  <p class="lead">
    ${entry.leftovers ? 'Leftovers eaten' : 'Cooked'}, and in the nest.
  </p>
`;

const leftoverDinner = (recipe) => html`
  <h1>${recipe.name}</h1>
  <p class="lead">
    Leftovers tonight. It is already cooked, so warm it until it is steaming hot, 165°F.
  </p>
  ${conflictFlag(recipe)}
  ${sidesLine(today())}
  <div class="row row--wrap">
    <button class="button" data-click="log-leftovers" data-recipe="${recipe.id}">We ate it</button>
    <button class="button button--secondary" data-click="pick-another-dinner">
      Cook something else
    </button>
  </div>
`;

function plannedDinner(recipe) {
  const usage = assess(recipe);
  const { pickMode } = store.kitchen;
  const isClosest = pickMode === 'none' && usage.missing.length > 0;
  return html`
    <h1>${recipe.name}</h1>
    <p class="lead">
      ${isClosest && 'Your kitchen does not cover a whole dinner yet. This one is closest. '}
      ${reasonFor(recipe, usage)}
    </p>
    ${conflictFlag(recipe)}
    ${lateNote(recipe)}
    ${sidesLine(today())}
    <p class="muted small">
      ${timeLine(recipe)}, for ${peopleCount(recipe.servingsEaten)}. About ${costEach(recipe)}.
      <button class="link link--inline" data-click="open-recipe" data-recipe="${recipe.id}">See recipe</button>
    </p>
    <div class="row row--wrap">
      <button class="button" data-click="start-cooking" data-recipe="${recipe.id}">Start cooking</button>
      <button class="button button--secondary" data-click="pick-another-dinner">Something else</button>
    </div>
    <button class="link" data-click="log-dinner" data-recipe="${recipe.id}">We already made this</button>
    <label class="pick-mode muted small" for="pick-mode">
      Chosen by
      <select id="pick-mode" data-change="pick-mode" aria-label="How to choose dinner">
        ${selectOptions(PICK_MODES, pickMode)}
      </select>
    </label>
  `;
}

function openDinner() {
  const isOut = isEatingOut(today());
  return html`
    <h1>${isOut ? 'Eating out tonight' : 'Nothing planned tonight'}</h1>
    <p class="lead">
      ${isOut && 'Changed your mind? '}
      ${
        store.dinners.length
          ? 'Pick one from what you have.'
          : 'No dinner in the book fits everything you avoid. Change it under your household.'
      }
    </p>
    <div><button class="button" data-click="pick-another-dinner">Find me a dinner</button></div>
  `;
}

function hero() {
  const cooked = cookedEntry(today(), 'dinner');
  const planned = plannedId(today(), 'dinner');
  const leftovers = cooked ? undefined : leftoverRecipe(planned);
  const recipe = leftovers ?? recipeById(cooked ? cooked.recipeId : planned);

  let dinner;
  if (!recipe) dinner = openDinner();
  else if (cooked) dinner = cookedDinner(recipe, cooked);
  else dinner = leftovers ? leftoverDinner(recipe) : plannedDinner(recipe);

  return html`
    <div class="hero">
      ${
        recipe
          ? html`<button class="hero__photo" data-click="open-recipe" data-recipe="${recipe.id}"
              aria-label="See the recipe for ${recipe.name}">${plate(recipe)}</button>`
          : html`<div class="hero__photo">${emptyPlate()}</div>`
      }
      <div class="hero__text container">${lastNightNote()}${dinner}</div>
    </div>
  `;
}

/** Asks about last night's dinner when nobody said whether it was cooked. */
function lastNightNote() {
  const { lastDinner } = store.kitchen;
  const recipe = recipeById(lastDinner?.recipeId);
  const isUnanswered =
    recipe &&
    !lastDinner.dismissed &&
    lastDinner.date === daysFromToday(-1) &&
    !cookedEntry(lastDinner.date, 'dinner');
  return (
    isUnanswered &&
    html`<section class="panel panel--compact">
      <h2>Did you make ${recipe.name} last night?</h2>
      <p>Say yes and the food you used comes off your pantry.</p>
      <div class="row row--wrap">
        <button class="button" data-click="confirm-last-dinner">Yes, we did</button>
        <button class="button button--secondary" data-click="dismiss-last-dinner">No</button>
      </div>
    </section>`
  );
}

/* The rest of the page */

/** Dinners from days the app was not opened. */
function missedNote() {
  const { missedDinners } = store.kitchen;
  return (
    missedDinners.length > 0 &&
    html`<section class="panel">
      <h2>Did you make these?</h2>
      <p>Your pantry stays right when what you cooked comes off it.</p>
      <ul class="list">${missedDinners.map(({ date, recipeId }) => {
        const { name } = recipeById(recipeId);
        return html`<li>
          <span class="grow"><b>${name}</b><br><span class="small muted">${weekdayName(date)}</span></span>
          <button class="chip" data-click="confirm-missed" data-date="${date}" aria-label="Yes, we made ${name}">Yes</button>
          <button class="chip" data-click="dismiss-missed" data-date="${date}" aria-label="No, we did not make ${name}">No</button>
        </li>`;
      })}</ul>
      ${
        missedDinners.length > 1 &&
        html`<div><button class="link" data-click="dismiss-missed">None of these</button></div>`
      }
    </section>`
  );
}

/** Food past its date, to be cleared in one go. */
export function expiredNote() {
  const names = [...new Set(expiredItems().map(({ food }) => food))];
  const shown = names.length > 4 ? [...names.slice(0, 3), `${names.length - 3} more`] : names;
  return (
    names.length > 0 &&
    html`<section class="panel">
      <h2>Past its date</h2>
      <p>
        ${capitalize(listWords(shown))}. DarsNest does not plan meals with ${names.length > 1 ? 'these' : 'this'}.
        The dates are estimates unless you set them.
      </p>
      <div class="row row--wrap">
        <button class="button button--secondary" data-click="remove-expired">Used up or thrown out</button>
        ${!isShowing('pantry') && html`<a class="link" href="#pantry">Change a date</a>`}
      </div>
    </section>`
  );
}

function weekStrip() {
  const { dinner } = store.kitchen.meals;
  return html`
    <div class="week-strip" id="week-strip" data-keep-scroll>
      ${weekAhead().map((date) => {
        const cooked = cookedEntry(date, 'dinner');
        const leftovers = leftoverRecipe(dinner[date]);
        const recipe = recipeById(cooked?.recipeId ?? dinner[date]) ?? leftovers;
        const isLeftovers = cooked ? cooked.leftovers : leftovers;
        const openLabel = isEatingOut(date) ? 'Eating out' : 'Not planned';
        return html`<button class="${date === today() ? 'is-today' : ''}" ${
          recipe
            ? html`data-click="open-recipe" data-recipe="${recipe.id}"`
            : html`data-click="choose-meal" data-date="${date}" data-meal="dinner"`
        }>
          ${recipe ? plate(recipe) : emptyPlate()}
          <b>${shortDayLabel(date)}</b>
          ${recipe ? `${isLeftovers ? 'Leftovers: ' : ''}${recipe.name}` : openLabel}
        </button>`;
      })}
    </div>
  `;
}

/** The prep list on the day itself, and what was promised for this evening. */
function prepNotes() {
  const { weekday, done } = store.kitchen.prep;
  const tasks = weekday !== null && prepDate() === today() ? planPrep().tasks : [];
  const finished = tasks.filter(isDone).length;
  let progress = `${things(tasks.length)} to do now make the week quicker.`;
  if (finished === tasks.length) progress = 'All done. The rest of the week is easier now.';
  else if (finished) progress = `${finished} of ${tasks.length} done.`;

  const due = Object.values(done).filter(
    ({ reminder }) => reminder?.date === today() && !reminder.done,
  );
  return html`
    ${
      tasks.length > 0 &&
      html`<section class="panel">
        <h2>Today is prep day</h2>
        <p>${progress}</p>
        <div><button class="button" data-click="open-prep">Open the prep list</button></div>
      </section>`
    }
    ${
      due.length > 0 &&
      html`<section class="panel">
        <h2>Tonight, for later</h2>
        ${due.map(
          ({ key, reminder }) => html`<div class="row row--between">
            <p class="grow">${reminder.text}</p>
            <button class="button button--secondary" data-click="finish-reminder" data-task="${key}">Done</button>
          </div>`,
        )}
      </section>`
    }
  `;
}

/** When a food gets used, or that nothing uses it yet. */
function plannedUse({ food, useBy }, usedFoods) {
  const meal = upcomingMeals().find(({ recipe, date }) => date <= useBy && usesFood(recipe, food));
  if (!meal) return usedFoods.has(food) ? 'Not in your plan yet' : 'Not used in any recipe here';
  const day = mealDayLabel(meal.date, meal.meal);
  const when = ['Tonight', 'Today'].includes(day) ? day.toLowerCase() : day;
  return `Planned for ${when}${meal.meal === 'dinner' ? '' : `, ${meal.meal}`}`;
}

function useFirst() {
  const items = store.kitchen.pantry
    .filter(
      ({ useBy, quantity }) =>
        useBy && daysLeft(useBy) >= 0 && daysLeft(useBy) <= USE_SOON_DAYS && quantity > 0,
    )
    .sort(byUseBy);
  const usedFoods = foodsInRecipes();
  return html`
    <section>
      <div class="row row--between">
        <h2>Use these first</h2>
        <button class="link" data-click="go-to-add-food">Add food</button>
      </div>
      ${
        items.length
          ? html`<ul class="list">${items.map(
              (item) => html`<li>
                <span><b>${foodTitle(item.food)}</b><br><span class="muted small">${plannedUse(item, usedFoods)}</span></span>
                <span class="list__aside ${daysLeft(item.useBy) < 2 ? 'urgent' : ''}">${useByLabel(item.useBy)}</span>
              </li>`,
            )}</ul>`
          : html`<p class="muted">Nothing is close to its date.</p>`
      }
    </section>
  `;
}

export const goalMeter = (saved, goal) => html`
  <div class="meter" role="img" aria-label="${Math.min(100, Math.round((saved / goal) * 100))}% of goal">
    <i style="width: ${Math.min(100, (saved / goal) * 100)}%"></i>
  </div>
`;

function nestSummary() {
  const { goal } = store.kitchen;
  const saved = totalSaved();
  return html`
    <section>
      <div class="row row--between"><h2>Your nest</h2><a class="link" href="#nest">Open</a></div>
      <div class="panel panel--compact">
        <p><b class="figure figure--small">${dollars(saved)}</b> kept of ${dollars(goal.amount)}, estimated</p>
        ${goalMeter(saved, goal.amount)}
        <p class="muted small">${goal.name}</p>
      </div>
    </section>
  `;
}

const footer = () => html`
  <footer class="footer">
    <p>
      Recipes are adapted from published ones, named on each page with their rating where there is one. Grocery prices, cooking times and shelf lives are estimates. DarsNest is not affiliated with or
      endorsed by the sites it links to.
      ${
        store.isUnsaved
          ? html`<b>This browser is not saving your kitchen, so it will be gone when you close the page.</b>`
          : 'Your kitchen is saved in this browser only.'
      }
    </p>
    <div class="footer__links">
      <button class="link" data-click="open-backup">Backup</button>
      <a class="link" href="#privacy">Privacy</a>
      <a class="link" href="#terms">Terms</a>
      <a class="link" href="#credits">Credits</a>
      <button class="link" data-click="start-over">Start over</button>
    </div>
  </footer>
`;

export function tonightPage() {
  const isLate = isTooLateFor('lunch');
  const mealsDate = isLate ? daysFromToday(1) : today();
  const shopping = planShopping();
  return html`
    ${hero()}
    <div class="container sections">
      ${conflictNote()}
      ${missedNote()}
      ${expiredNote()}
      <section>
        <div class="row row--between"><h2>This week</h2><a class="link" href="#menu">See the menu</a></div>
        ${weekStrip()}
      </section>
      ${prepNotes()}
      <section>
        <h2>Breakfast and lunch ${isLate ? 'tomorrow' : 'today'}</h2>
        <div class="meal-rows">
          ${DAY_MEALS.map((meal) => mealRow(mealsDate, meal, shopping, { showEmpty: true }))}
        </div>
      </section>
      <div class="columns">${useFirst()}${nestSummary()}</div>
      ${footer()}
    </div>
  `;
}

on('click', {
  'pick-another-dinner'() {
    markUndo();
    pickAnotherDinner();
    refresh({ toTop: true });
  },
  'dismiss-last-dinner'() {
    markUndo();
    store.kitchen.lastDinner.dismissed = true;
    refresh();
    toast('Left in your pantry', { canUndo: true });
  },
  'dismiss-missed'({ date }) {
    const { kitchen } = store;
    markUndo();
    kitchen.missedDinners = date
      ? kitchen.missedDinners.filter((entry) => entry.date !== date)
      : [];
    refresh();
    toast('Left in your pantry', { canUndo: true });
  },
  'remove-expired'() {
    markUndo();
    const count = removeExpired();
    refresh();
    toast(`${countOf(count, 'food')} taken off your pantry`, { canUndo: true });
  },
  'finish-reminder'({ task }) {
    const finished = store.kitchen.prep.done[task];
    if (!finished) return;
    markUndo();
    finished.reminder.done = true;
    refresh();
    toast('Done', { canUndo: true });
  },
});

on('change', {
  'pick-mode'(_, { value }) {
    const { kitchen } = store;
    markUndo();
    kitchen.pickMode = value;
    kitchen.passedOver = [];
    kitchen.meals.dinner[today()] = null;
    pickAnotherDinner();
    kitchen.passedOver = [];
    refresh();
  },
});
