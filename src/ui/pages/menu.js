/** Every dish, with search and filters. Pick a day, tap Add, and the next day is up. */
import { isMeatless } from '../../domain/assistant.js';
import { isSideDish, recipeById } from '../../domain/catalog.js';
import { isQuick, mixMeats, score } from '../../domain/planner.js';
import { durationLabel } from '../../domain/scaling.js';
import {
  OPEN,
  clearDinner,
  cookedEntry,
  hiddenRecipeCount,
  isEatingOut,
  leftoverRecipe,
  leftoversCookedOn,
  openDays,
  pickDinner,
  plannedId,
  recipesFor,
  toggleSide,
  uncookedDays,
} from '../../domain/schedule.js';
import { assess } from '../../domain/shopping.js';
import { mealDayLabel, nightLabel, shortDayLabel, weekAhead } from '../../lib/dates.js';
import { $, $$, render } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { capitalize, costLabel, countOf } from '../../lib/text.js';
import { markUndo, store } from '../../state/store.js';
import {
  costEach,
  coveredLabel,
  emptyPlate,
  favoriteButton,
  mealsLabel,
  plate,
  selectOptions,
  stars,
} from '../components.js';
import { on } from '../events.js';
import { goTo, isShowing, refresh, refreshTabs, saveKitchen } from '../screen.js';
import { closeSheet, openSheet } from '../sheet.js';
import { toast } from '../toast.js';

const CATEGORIES = {
  breakfast: [
    ['all', 'All breakfasts'],
    ['kids', 'Kid friendly'],
  ],
  lunch: [
    ['all', 'All lunches'],
    ['kids', 'Kid friendly'],
    ['dinner', 'Dinner dishes'],
  ],
  dinner: [
    ['all', 'All dinners'],
    ['kids', 'Kid friendly'],
    ['italian', 'Italian'],
    ['mexican', 'Mexican'],
    ['american', 'American'],
    ['asian', 'Asian'],
    ['comfort', 'Comfort'],
    ['lunch', 'Lunch dishes'],
    ['breakfast', 'Breakfast for dinner'],
    ['side', 'Sides'],
    ['sauce', 'Sauces'],
    ['dessert', 'Desserts'],
  ],
};

/** @type {Record<string, { label: string, matches: (recipe, usage) => boolean }>} */
const FILTERS = {
  covered: { label: 'Nothing to buy', matches: (_, { missing }) => !missing.length },
  underFive: { label: 'Under $5 to buy', matches: (_, { cost }) => cost < 5 },
  expiring: { label: 'Uses food going off', matches: (_, { expiring }) => expiring.length > 0 },
  topRated: { label: 'Rated 4.9 or higher', matches: ({ source }) => source.rating >= 4.9 },
  meatless: { label: 'No meat or fish', matches: isMeatless },
  quick: { label: '30 minutes or less', matches: isQuick },
  favorites: { label: 'Saved', matches: ({ id }) => store.kitchen.favorites[id] },
};

const WITH_WAITING = 1000;
/** Lowest first. */
const SORT_KEYS = {
  best: ({ recipe, usage }) => -score(recipe, usage),
  cost: ({ usage }) => usage.cost,
  savings: ({ recipe }) => recipe.homeCost / recipe.servingsEaten,
  time: ({ recipe }) => recipe.minutes + (recipe.wait ? WITH_WAITING : 0),
};
const SORT_OPTIONS = [
  ['best', 'Best fit'],
  ['cost', 'Cheapest to buy'],
  ['savings', 'Cheapest to make'],
  ['time', 'Quickest'],
  ['name', 'A to Z'],
];

/** Dishes drawn at once. The rest come with "Show more". */
const PAGE_SIZE = 24;

const view = {
  /** @type {import('../../types.js').Meal} */
  meal: 'dinner',
  /** The day the next pick is for. */
  date: undefined,
  category: 'all',
  query: '',
  sort: 'best',
  /** @type {Set<string>} */
  filters: new Set(),
  shown: PAGE_SIZE,
};

const nextOpenDay = () => {
  const open =
    view.meal === 'dinner'
      ? uncookedDays('dinner').find((date) => plannedId(date, 'dinner') === OPEN)
      : openDays(view.meal)[0];
  return open ?? uncookedDays(view.meal)[0];
};

function selectNextDay() {
  const days = uncookedDays(view.meal);
  view.date = days[days.indexOf(view.date) + 1] ?? days[0];
}

/* The list of dishes */

function inCategory() {
  const { meal, category } = view;
  const offered = new Set(recipesFor(meal));
  switch (category) {
    case 'all':
      return (recipe) => offered.has(recipe);
    case 'kids':
      return (recipe) => recipe.kidFriendly && offered.has(recipe);
    case 'dinner':
      return (recipe) => store.dinners.includes(recipe);
    case 'family':
      return (recipe) =>
        recipe.family &&
        (meal === 'dinner'
          ? recipe.category !== 'breakfast'
          : offered.has(recipe) || !isSideDish(recipe));
    default:
      return (recipe) => recipe.category === category;
  }
}

function findRecipes() {
  const query = view.query.trim().toLowerCase();
  const matchesQuery = ({ name, ingredients }) =>
    name.toLowerCase().includes(query) ||
    ingredients.some(({ label }) => label.toLowerCase().includes(query));
  const results = store.available
    .filter(inCategory())
    .filter(matchesQuery)
    .map((recipe) => ({ recipe, usage: assess(recipe, view.date) }))
    .filter(({ recipe, usage }) =>
      [...view.filters].every((filter) => FILTERS[filter].matches(recipe, usage)),
    );
  const sortKey = SORT_KEYS[view.sort];
  results.sort(
    sortKey
      ? (a, b) => sortKey(a) - sortKey(b)
      : (a, b) => a.recipe.name.localeCompare(b.recipe.name),
  );
  return view.sort === 'best' && !query ? mixMeats(results) : results;
}

const daysPlannedWith = (recipe) =>
  uncookedDays(view.meal).filter((date) =>
    isSideDish(recipe)
      ? store.kitchen.sides[date]?.includes(recipe.id)
      : plannedId(date, view.meal) === recipe.id,
  );

/** The button that puts a dish on the chosen day, or takes it off again. */
function addButton(recipe) {
  const planned = daysPlannedWith(recipe);
  const isOn = planned.includes(view.date);
  const day = shortDayLabel(view.date);
  const label = isOn ? `On ${day}, remove` : `Add to ${day}`;
  const meal = view.meal === 'dinner' ? '' : `, ${view.meal}`;
  return html`
    <button class="add-button" data-click="toggle-in-plan" data-recipe="${recipe.id}"
      aria-pressed="${String(isOn)}" aria-label="${label}: ${recipe.name}${meal}">${label}</button>
    <span class="small muted">${
      planned.length > 0 && !isOn && `Planned ${planned.map(shortDayLabel).join(', ')}`
    }</span>
  `;
}

function menuItem({ recipe, usage }) {
  const { missing, cost } = usage;
  const shopping = missing.length
    ? `Buy ${missing.length} for ${costLabel(cost)}`
    : coveredLabel(recipe);
  const time = `${durationLabel(recipe)}${recipe.wait ? ' + wait' : ''}`;
  const canAdd = !isSideDish(recipe) || view.meal === 'dinner';
  return html`
    <div class="menu-item">
      <button class="card" data-click="open-recipe" data-recipe="${recipe.id}">
        ${plate(recipe)}
        <b>${recipe.name}</b>
        <span class="small muted">${stars(recipe)} ${time}</span>
        <span class="small positive">${costEach(recipe)}</span>
        <span class="small muted">${shopping}</span>
      </button>
      ${favoriteButton(recipe, store.kitchen.favorites[recipe.id])}
      ${canAdd && html`<div class="menu-item__add" data-add="${recipe.id}">${addButton(recipe)}</div>`}
    </div>
  `;
}

const nothingFound = () => {
  const hasNoFavorites =
    view.filters.has('favorites') && !Object.keys(store.kitchen.favorites).length;
  return html`<p class="muted">${
    hasNoFavorites
      ? 'Nothing saved yet. Tap the heart on a meal you like.'
      : 'No meal matches that. Try fewer filters or one ingredient.'
  }</p>`;
};

const filterLabel = () => (view.filters.size ? `Filter, ${view.filters.size} on` : 'Filter');

function resultCount(count) {
  const hidden = hiddenRecipeCount();
  const shown = countOf(count, 'dish', 'dishes');
  return hidden ? `${shown}, ${hidden} hidden for your household` : shown;
}

function resultCards(results) {
  const more = results.length - view.shown;
  return html`
    ${results.slice(0, view.shown).map(menuItem)}
    ${
      more > 0 &&
      html`<button class="button button--secondary card-grid__more" data-click="show-more">
        Show ${Math.min(more, PAGE_SIZE)} more
      </button>`
    }
  `;
}

/** Redraws the dishes only, so that typing in the search field is not interrupted. */
function refreshResults({ fromStart = true } = {}) {
  if (fromStart) view.shown = PAGE_SIZE;
  const results = findRecipes();
  render($('#results'), results.length ? resultCards(results) : nothingFound());
  $('#result-count').textContent = resultCount(results.length);
  $('#filter-button').textContent = filterLabel();
  const showButton = $('#show-results');
  if (showButton) {
    showButton.textContent = results.length
      ? `Show ${mealsLabel(results.length)}`
      : 'No meals match';
  }
}

/* The days along the top */

const dayPicker = () =>
  html`${weekAhead().map((date) => {
    const { meal } = view;
    const cooked = cookedEntry(date, meal);
    const planned = plannedId(date, meal);
    const recipe = recipeById(cooked?.recipeId ?? planned) ?? leftoverRecipe(planned);
    const isOut = meal === 'dinner' && isEatingOut(date);
    let status = isOut ? 'Eating out' : 'Not planned';
    if (cooked) status = 'Cooked';
    else if (recipe) status = recipe.name;
    return html`
    <button data-click="select-day" data-date="${date}" aria-pressed="${String(date === view.date)}"
      ${cooked ? 'disabled' : ''}>
      ${recipe ? plate(recipe) : emptyPlate(isOut ? 'Out' : '+')}
      <b>${shortDayLabel(date)}</b><span class="visually-hidden">${status}</span>
    </button>
  `;
  })}`;

/** After a pick only the labels change, so the page does not jump. */
function refreshLabels() {
  render($('#day-picker'), dayPicker());
  for (const element of $$('[data-add]')) {
    render(element, addButton(recipeById(element.dataset.add)));
  }
  refreshTabs();
}

export function menuPage() {
  if (!uncookedDays(view.meal).includes(view.date)) view.date = nextOpenDay();
  const hasFamilyRecipes = store.kitchen.familyRecipes.some(({ deleted }) => !deleted);
  const categories = [
    ...CATEGORIES[view.meal],
    ...(hasFamilyRecipes ? [['family', 'Our recipes']] : []),
  ];
  const results = findRecipes();
  return html`
    <div class="page container">
      <div>
        <div class="row row--between">
          <h1>Menu</h1>
          <button class="link" data-click="add-family-recipe">Add a family recipe</button>
        </div>
        <p class="muted page__intro">Pick a day, then tap Add on a meal. Stars are from the site each
          recipe is based on, for the original.</p>
      </div>
      <div class="segmented" role="group" aria-label="Which meal">
        ${Object.keys(CATEGORIES).map(
          (meal) =>
            html`<button data-click="select-meal" data-meal="${meal}" aria-pressed="${String(meal === view.meal)}">${capitalize(meal)}</button>`,
        )}
      </div>
      <div class="day-bar"><div class="day-picker" id="day-picker">${dayPicker()}</div></div>
      <div class="stack stack--tight">
        <div class="row">
          <input class="field" id="search" type="search" placeholder="Dish or ingredient"
            aria-label="Search meals" value="${view.query}" data-input="search">
          <button class="button button--secondary" id="filter-button" data-click="open-filters">${filterLabel()}</button>
        </div>
        <div class="chips" id="categories" role="group" aria-label="Kind of meal" data-keep-scroll>
          ${categories.map(
            ([id, label]) =>
              html`<button class="chip" data-click="select-category" data-category="${id}" aria-pressed="${String(id === view.category)}">${label}</button>`,
          )}
        </div>
        <span class="muted small" id="result-count" role="status">${resultCount(results.length)}</span>
      </div>
      <div class="card-grid" id="results">${results.length ? resultCards(results) : nothingFound()}</div>
      <div><a class="button button--secondary" href="#week">See my week</a></div>
    </div>
  `;
}

const filterSheet = () => html`
  <h2>Filter meals</h2>
  <div class="chips chips--wrap" role="group" aria-label="Show only">
    ${Object.entries(FILTERS).map(
      ([id, { label }]) =>
        html`<button class="chip" data-click="toggle-filter" data-filter="${id}" aria-pressed="${String(view.filters.has(id))}">${label}</button>`,
    )}
  </div>
  <label for="sort">Sort by
    <select class="field" id="sort" data-change="sort" aria-label="Sort meals">
      ${selectOptions(SORT_OPTIONS, view.sort)}
    </select>
  </label>
  <button class="button" id="show-results" data-click="close-sheet"></button>
`;

/* Putting dishes on the plan */

function toggleDayMeal(recipe) {
  const { meal, date } = view;
  const planned = store.kitchen.meals[meal];
  const day = mealDayLabel(date, meal);
  if (planned[date] === recipe.id) {
    delete planned[date];
    return `${day}: ${meal} is open again`;
  }
  planned[date] = recipe.id;
  selectNextDay();
  return `${day}, ${meal}: ${recipe.name}`;
}

function toggleDinner(recipe) {
  const { date } = view;
  const before = plannedId(date, 'dinner');
  if (before === recipe.id) {
    clearDinner(date);
    return `${nightLabel(date)} is open again`;
  }
  // A dish that was already planned moves here, and the two nights trade places.
  const otherNight = uncookedDays('dinner').find((day) => plannedId(day, 'dinner') === recipe.id);
  pickDinner(date, recipe.id);
  if (otherNight) {
    if (recipeById(before) && !leftoversCookedOn(otherNight, before)) {
      pickDinner(otherNight, before);
    } else {
      clearDinner(otherNight);
    }
  }
  selectNextDay();
  return `${nightLabel(date)}: ${recipe.name}`;
}

function toggleSideDish(recipe) {
  const night = nightLabel(view.date);
  return toggleSide(view.date, recipe.id)
    ? `${night}: ${recipe.name} goes with dinner`
    : `${recipe.name} is off ${night}`;
}

/** Opens the menu for a day, such as from "Pick a meal" on the week page. */
export function openMenu({ date, meal = 'dinner', category }) {
  view.shown = PAGE_SIZE;
  if (meal !== view.meal || category) view.category = category ?? 'all';
  view.meal = meal;
  view.date = date;
  closeSheet();
  goTo('menu');
}

const pressOnly = (selector, isPressed) => {
  for (const button of $$(selector)) {
    button.setAttribute('aria-pressed', String(isPressed(button.dataset)));
  }
};

on('click', {
  'select-meal'({ meal }) {
    view.meal = meal;
    view.category = 'all';
    view.shown = PAGE_SIZE;
    view.date = nextOpenDay();
    refresh();
  },
  'select-day'({ date }) {
    view.date = date;
    refreshLabels();
  },
  'select-category'({ category }) {
    view.category = category;
    pressOnly('[data-category]', (data) => data.category === category);
    refreshResults();
  },
  'show-more'() {
    const first = view.shown;
    view.shown += PAGE_SIZE;
    refreshResults({ fromStart: false });
    $$('#results .card')[first]?.focus({ preventScroll: true });
  },
  'open-filters'() {
    openSheet(filterSheet());
    refreshResults({ fromStart: false });
  },
  'toggle-filter'({ filter }) {
    if (!view.filters.delete(filter)) view.filters.add(filter);
    pressOnly('[data-filter]', (data) => view.filters.has(data.filter));
    refreshResults();
  },
  'toggle-in-plan'({ recipe: id }) {
    const recipe = recipeById(id);
    markUndo();
    let message;
    if (isSideDish(recipe)) message = toggleSideDish(recipe);
    else if (view.meal === 'dinner') message = toggleDinner(recipe);
    else message = toggleDayMeal(recipe);
    saveKitchen();
    refreshLabels();
    toast(message, { canUndo: true });
  },
  'show-in-menu': ({ date, meal }) => openMenu({ date, meal }),
  'show-sides-in-menu': ({ date }) => openMenu({ date, category: 'side' }),
  'toggle-favorite'({ recipe }) {
    const { favorites } = store.kitchen;
    if (favorites[recipe]) delete favorites[recipe];
    else favorites[recipe] = true;
    saveKitchen();
    pressOnly(`.favorite[data-recipe="${recipe}"]`, () => favorites[recipe]);
    if (view.filters.has('favorites') && isShowing('menu')) refreshResults({ fromStart: false });
  },
});

on('input', {
  search(_, { value }) {
    view.query = value;
    refreshResults();
  },
});

on('change', {
  sort(_, { value }) {
    view.sort = value;
    refreshResults();
  },
});
