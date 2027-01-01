import { recipeById } from '../../domain/catalog.js';
import { fillMeal, planDinners, replaceConflictingMeals } from '../../domain/planner.js';
import { isDone, planPrep, prepDate } from '../../domain/prep-day.js';
import { leftoverDinners } from '../../domain/scaling.js';
import {
  DAY_MEALS,
  EATING_OUT,
  OPEN,
  cookedEntry,
  describeMeals,
  isEatingOut,
  isHandPicked,
  isTooLateFor,
  leftoverRecipe,
  leftoversOf,
  mealCount,
  mealPlural,
  nightForLeftovers,
  openDays,
  pickDinner,
  plannedId,
  plannedRecipe,
  plansMoreThanDinners,
  sidesFor,
  toggleSide,
  uncookedDays,
  upcomingMeals,
} from '../../domain/schedule.js';
import { planShopping } from '../../domain/shopping.js';
import { durationLabel } from '../../domain/scaling.js';
import {
  mealDayLabel,
  nightLabel,
  shortDayLabel,
  today,
  weekAhead,
  weekdayName,
} from '../../lib/dates.js';
import { $, closeDialog, dialogs } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { aboutDollars, capitalize, countOf, dollars, listWords } from '../../lib/text.js';
import { markUndo, snapshot, store } from '../../state/store.js';
import {
  conflictFlag,
  conflictNote,
  emptyPlate,
  foodsToBuy,
  mealRow,
  mealsLabel,
  plate,
  sideRow,
  things,
} from '../components.js';
import { on } from '../events.js';
import { refresh } from '../screen.js';
import { closeSheet, openSheet } from '../sheet.js';
import { toast } from '../toast.js';

const SMALLEST_BUDGET = 15;
const LARGEST_BUDGET = 300;
const BUDGET_STEP = 5;
/** Worth mentioning from a dollar up. */
const NOTABLE_RESCUE = 1;

/** @param {{ id: string, name: string, label?: string }} options `name` is its event handler */
export const budgetSlider = ({ id, name, label }) => html`
  <input type="range" id="${id}" min="${SMALLEST_BUDGET}" max="${LARGEST_BUDGET}" step="${BUDGET_STEP}"
    value="${store.kitchen.budget}" data-input="${name}" data-change="${name}"
    ${label ? html`aria-label="${label}"` : ''}>
`;

/** What the plan costs, next to eating out. */
function planSummary(shopping) {
  const meals = upcomingMeals();
  const leftovers = weekAhead().map((date) =>
    cookedEntry(date, 'dinner') ? undefined : leftoverRecipe(plannedId(date, 'dinner')),
  );
  const restaurantCost = [...meals.map(({ recipe }) => recipe), ...leftovers].reduce(
    (sum, recipe) => sum + (recipe?.restaurantCost ?? 0),
    0,
  );
  const cost = aboutDollars(shopping.cost);

  let summary;
  if (shopping.cost > store.kitchen.budget) {
    const cutBack = plansMoreThanDinners() ? 'take a meal out' : 'mark a night as eating out';
    summary = `This plan needs ${cost} at the store, which is over your budget. Raise the budget, ${cutBack}, or let DarsNest plan the dinners.`;
  } else if (meals.length) {
    summary = `${describeMeals(meals)} for ${cost} at the store, using what you already have.`;
  } else {
    summary = 'Nothing planned yet.';
  }
  return html`
    <p>
      ${summary}
      ${restaurantCost > 0 && `We estimate eating out would cost ${aboutDollars(restaurantCost)}.`}
      ${
        shopping.rescued >= NOTABLE_RESCUE &&
        html`This plan also saves <b class="positive">${aboutDollars(shopping.rescued)}</b> of food
          that is close to its date.`
      }
    </p>
  `;
}

const dayHeading = (date, canChange) => html`
  <div class="day__heading">
    <b>${nightLabel(date)}</b>
    ${canChange && html`<button data-click="choose-meal" data-date="${date}" data-meal="dinner">Change</button>`}
  </div>
`;

const dinnerTitle = (recipe, prefix = '') => html`
  <h3><button data-click="open-recipe" data-recipe="${recipe.id}">${prefix}${recipe.name}</button></h3>
`;

const leftoverNight = (date, recipe) => html`
  <article class="dinner">
    ${plate(recipe)}
    <div>
      ${dayHeading(date, true)}
      ${dinnerTitle(recipe, 'Leftovers: ')}
      <span class="small positive">Already cooked, nothing to buy</span>
      ${conflictFlag(recipe)}
    </div>
  </article>
`;

const openNight = (date) => html`
  <article class="dinner">
    ${emptyPlate()}
    <div>
      ${dayHeading(date, false)}
      <h3>${isEatingOut(date) ? 'Eating out' : 'Not planned yet'}</h3>
      <button class="link" data-click="show-in-menu" data-date="${date}" data-meal="dinner">
        ${isEatingOut(date) ? 'Cook instead' : 'Pick a meal'}
      </button>
    </div>
  </article>
`;

function dinnerShopping(usage) {
  const { missing } = usage;
  if (!missing.length) return html`<span class="positive">Nothing to buy</span>`;
  const first = listWords(foodsToBuy(usage).slice(0, 2));
  return `Buy ${missing.length}: ${first}${missing.length > 2 ? ' and more' : ''}`;
}

function cookedOrPlannedNight(date, recipe, shopping) {
  const cooked = cookedEntry(date, 'dinner');
  const restNight =
    !cooked?.leftovers && leftoverDinners(recipe) > 0 && nightForLeftovers(date, recipe.id);
  const details = cooked
    ? html`<span class="positive">${cooked.leftovers ? 'Leftovers eaten' : 'Cooked'}</span>`
    : html`${dinnerShopping(shopping.usageFor(date, 'dinner'))}${isHandPicked(date) && ', your pick'}, ${durationLabel(recipe)}`;
  return html`
    <article class="dinner">
      ${plate(recipe)}
      <div>
        ${dayHeading(date, !cooked)}
        ${dinnerTitle(recipe)}
        <span class="small">${details}</span>
        ${!cooked && conflictFlag(recipe)}
        ${
          restNight &&
          html`<button class="link" data-click="plan-leftovers" data-recipe="${recipe.id}" data-date="${date}">
            Eat the rest ${shortDayLabel(restNight)}
          </button>`
        }
      </div>
    </article>
  `;
}

function dinnerOn(date, shopping) {
  const cooked = cookedEntry(date, 'dinner');
  const planned = plannedId(date, 'dinner');
  const leftovers = leftoverRecipe(planned);
  if (!cooked && leftovers) return leftoverNight(date, leftovers);
  const recipe = recipeById(cooked?.recipeId ?? planned);
  return recipe ? cookedOrPlannedNight(date, recipe, shopping) : openNight(date);
}

/** Buttons for what a day does not have yet. */
function dayAdditions(date) {
  const openMeals = DAY_MEALS.filter(
    (meal) =>
      !cookedEntry(date, meal) &&
      !plannedRecipe(date, meal) &&
      (date !== today() || !isTooLateFor(meal)),
  );
  const canAddSide = !cookedEntry(date, 'dinner') && !isEatingOut(date);
  if (!openMeals.length && !canAddSide) return '';
  return html`
    <div class="day__additions">
      ${openMeals.map(
        (meal) => html`<button data-click="choose-meal" data-date="${date}" data-meal="${meal}"
          aria-label="Add ${meal}, ${mealDayLabel(date, meal)}">+ ${capitalize(meal)}</button>`,
      )}
      ${
        canAddSide &&
        html`<button data-click="choose-side" data-date="${date}" aria-label="Add a side, ${nightLabel(date)}">+ Side</button>`
      }
    </div>
  `;
}

const dayCard = (date, shopping) => html`
  <div class="day">
    ${dinnerOn(date, shopping)}
    ${sidesFor(date).map((recipe) => sideRow(date, recipe, shopping))}
    ${DAY_MEALS.map((meal) => mealRow(date, meal, shopping))}
    ${dayAdditions(date)}
  </div>
`;

function prepPanel() {
  const { tasks } = planPrep();
  const finished = tasks.filter(isDone).length;
  const isSet = store.kitchen.prep.weekday !== null;
  let description = 'Plan a few meals and get one list of what to chop, mix and cook ahead.';
  if (finished) description = `${finished} of ${tasks.length} done.`;
  else if (tasks.length) {
    description = `${things(tasks.length)} you can chop, mix or cook ahead for the meals below.`;
  }
  return html`
    <div class="panel">
      <h2>Prep day${isSet && `: ${weekdayName(prepDate())}`}</h2>
      <p>${description}</p>
      <div>
        <button class="button button--secondary" data-click="open-prep">
          ${isSet ? 'Open the prep list' : 'Set up prep day'}
        </button>
      </div>
    </div>
  `;
}

export function weekPage() {
  const shopping = planShopping();
  const unfilled = DAY_MEALS.filter((meal) => openDays(meal).length);
  return html`
    <div class="page page--week container">
      <div class="budget">
        <h1>Your week</h1>
        ${planSummary(shopping)}
        <label for="budget" class="budget__label">
          <span>Grocery budget</span><b id="budget-amount">${dollars(store.kitchen.budget)}</b>
        </label>
        ${budgetSlider({ id: 'budget', name: 'budget' })}
        <div class="button-grid">
          <a class="button" href="#menu">Choose meals</a>
          <button class="button button--secondary" data-click="replan">
            Plan ${plansMoreThanDinners() ? 'dinners' : 'it'} for me
          </button>
        </div>
      </div>
      ${conflictNote()}
      ${
        unfilled.length > 0 &&
        html`<div class="row row--wrap">${unfilled.map(
          (meal) =>
            html`<button class="link" data-click="fill-meal" data-meal="${meal}">Fill in ${mealPlural(meal)}</button>`,
        )}</div>`
      }
      <div class="days">${weekAhead().map((date) => dayCard(date, shopping))}</div>
      ${prepPanel()}
      <div class="row row--between row--wrap">
        <p class="small muted grow">Meals you picked yourself stay put when the plan changes.</p>
        <button class="link" data-click="clear-week">Clear the week</button>
      </div>
    </div>
  `;
}

/** Plans the dinners again around the ones picked by hand. */
function replan() {
  const { meals } = store.kitchen;
  const nights = uncookedDays('dinner');
  const picks = nights.filter((date) => plannedRecipe(date, 'dinner') && isHandPicked(date));
  const kept = {};
  for (const date of weekAhead()) {
    const planned = meals.dinner[date];
    if (planned === EATING_OUT || leftoverRecipe(planned) || picks.includes(date)) {
      kept[date] = planned;
    }
  }
  const isAllPicked = nights.every((date) => kept[date]);
  if (!isAllPicked && plannedRecipe(today(), 'dinner')) kept[today()] = meals.dinner[today()];
  meals.dinner = planDinners(kept);
  refresh();

  let message = 'Fresh plan ready';
  if (isAllPicked) message = 'Every night is already your pick';
  else if (picks.length) message = `Planned around your ${countOf(picks.length, 'pick')}`;
  return message;
}

/** @param {'all' | import('../../types.js').Meal} what */
function clearWeek(what) {
  const { meals, sides } = store.kitchen;
  const isCleared = (meal) => what === 'all' || what === meal;
  for (const meal of DAY_MEALS.filter(isCleared)) {
    for (const date of uncookedDays(meal)) delete meals[meal][date];
  }
  if (isCleared('dinner')) {
    for (const date of uncookedDays('dinner')) {
      meals.dinner[date] = OPEN;
      delete sides[date];
    }
    store.kitchen.picked = {};
  }
}

const clearChoices = () => {
  const planned = upcomingMeals();
  const choices = [
    ['all', 'Everything'],
    ...['breakfast', 'lunch', 'dinner']
      .filter((meal) => planned.some((entry) => entry.meal === meal))
      .map((meal) => [meal, capitalize(mealPlural(meal))]),
  ];
  return html`
    <h2>What should be cleared?</h2>
    ${choices.map(
      ([value, label]) =>
        html`<button class="button button--secondary" data-click="clear-week" data-meal="${value}">${label}</button>`,
    )}
  `;
};

on('click', {
  replan() {
    markUndo();
    toast(replan(), { canUndo: true });
  },
  'fill-meal'({ meal }) {
    markUndo();
    const added = fillMeal(meal);
    refresh();
    if (added) toast(`${mealCount(added, meal)} added`, { canUndo: true });
    else toast('Nothing in the book fits');
  },
  'clear-week'({ meal }) {
    if (!meal && plansMoreThanDinners()) {
      openSheet(clearChoices());
      return;
    }
    markUndo();
    clearWeek(meal ?? 'all');
    closeSheet();
    refresh({ toTop: true });
    toast(
      (meal ?? 'all') === 'all' ? 'Your week is empty' : `${capitalize(mealPlural(meal))} cleared`,
      { canUndo: true },
    );
  },
  'remove-side'({ recipe, date }) {
    markUndo();
    toggleSide(date, recipe);
    refresh();
    toast(`${recipeById(recipe).name} is off ${nightLabel(date)}`, { canUndo: true });
  },
  'plan-leftovers'({ recipe, date }) {
    const night = nightForLeftovers(date, recipe);
    if (!night) return;
    markUndo();
    if (!cookedEntry(date, 'dinner')) pickDinner(date, recipe);
    store.kitchen.meals.dinner[night] = leftoversOf(recipe);
    delete store.kitchen.picked[night];
    closeDialog(dialogs.cook);
    refresh();
    toast(`Leftovers on ${nightLabel(night)}`, { canUndo: true });
  },
  'replace-conflicts'() {
    markUndo();
    const replaced = replaceConflictingMeals();
    refresh();
    toast(`${mealsLabel(replaced)} replaced`, { canUndo: true });
  },
});

/** The kitchen before the slider moved. */
let beforeBudgetChange = null;

on('input', {
  budget(_, { value }) {
    beforeBudgetChange ??= snapshot();
    store.kitchen.budget = Number(value);
    $('#budget-amount').textContent = dollars(value);
  },
});

on('change', {
  budget() {
    if (!beforeBudgetChange) return;
    const before = JSON.parse(beforeBudgetChange).meals.dinner;
    replan();
    markUndo(beforeBudgetChange);
    beforeBudgetChange = null;
    const { meals, budget } = store.kitchen;
    const changed = weekAhead().filter((date) => before[date] !== meals.dinner[date]).length;
    const result = changed ? `${mealCount(changed, 'dinner')} changed` : 'Same dinners';
    toast(`Budget ${dollars(budget)}. ${result}`, { canUndo: true });
  },
});
