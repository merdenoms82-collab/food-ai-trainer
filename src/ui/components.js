/** Pieces of markup that several screens share. */
import {
  allergenLabel,
  avoidedBy,
  describeConflicts,
  labelsToRead,
  unknownAvoided,
} from '../domain/allergens.js';
import { foods, recipeById, recipes } from '../domain/catalog.js';
import { fitsTonight, minutesUntilReady } from '../domain/planner.js';
import {
  conflictingMeals,
  conflictsAtHome,
  cookedEntry,
  isEatingOut,
  plannedId,
  sidesFor,
} from '../domain/schedule.js';
import { assess } from '../domain/shopping.js';
import { nameStaples, staplesToCheck } from '../domain/staples.js';
import { durationLabel } from '../domain/scaling.js';
import { TEMPERATURE_SOURCE, temperaturesFor } from '../domain/temperatures.js';
import { sheetRows } from '../data/quick-add.js';
import { mealDayLabel } from '../lib/dates.js';
import { html, joinMarkup } from '../lib/html.js';
import {
  aboutDollars,
  capitalize,
  costLabel,
  countOf,
  dollarsAndCents,
  listWords,
  peopleCount,
  plural,
} from '../lib/text.js';
import { household } from '../state/store.js';
import { icons } from './icons.js';
import { isShowing } from './screen.js';

/* Pictures */

const photoPath = ({ id }) => `images/recipes/${id.replace(/^r_/, '').replaceAll('_', '-')}.jpg`;

/** Stands in for a photo. Family recipes have none. */
export const letterPlate = (letter) =>
  html`<span class="plate plate--letter" aria-hidden="true">${letter}</span>`;

const initialOf = ({ name }) => [...name][0].toUpperCase();

export const plate = (recipe) =>
  recipe.family
    ? letterPlate(initialOf(recipe))
    : html`<img class="plate" src="${photoPath(recipe)}" alt="" loading="lazy" decoding="async"
        data-initial="${initialOf(recipe)}">`;

export const emptyPlate = (text = '') =>
  html`<span class="plate plate--empty" aria-hidden="true">${text}</span>`;

const PHOTOS_PER_ROW = 8;
const percentOf = (position, count) => (count > 1 ? (position / (count - 1)) * 100 : 0);

/** One photo out of a sheet of many. */
export function foodPhoto(food) {
  const { sheet, index } = foods[food].photo;
  const rows = sheetRows[sheet];
  const x = percentOf(index % PHOTOS_PER_ROW, PHOTOS_PER_ROW);
  const y = percentOf(Math.floor(index / PHOTOS_PER_ROW), rows);
  const style = [
    `background-image: url(images/foods/${sheet}.jpg)`,
    `background-position: ${x}% ${y}%`,
    `background-size: ${PHOTOS_PER_ROW * 100}% ${rows * 100}%`,
  ].join('; ');
  return html`<span class="food-photo" style="${style}"></span>`;
}

/* Controls */

/** @param {[value: string, label: string][]} options */
export const selectOptions = (options, selected) =>
  options.map(
    ([value, label]) =>
      html`<option value="${value}" ${value === selected ? 'selected' : ''}>${label}</option>`,
  );

export const favoriteButton = ({ id, name }, isFavorite) => html`
  <button class="favorite" data-click="toggle-favorite" data-recipe="${id}"
    aria-pressed="${String(Boolean(isFavorite))}" aria-label="Save ${name}">${icons.heart}</button>
`;

export const addFoodForm = (inputId) => html`
  <form class="stack stack--tight" data-submit="add-foods">
    <textarea class="field" id="${inputId}" rows="3" aria-label="Foods you have"
      placeholder="eggs, 2 lb chicken, milk, rice" autocomplete="off"></textarea>
    <div class="row row--wrap">
      <button class="button">Add to pantry</button>
      <span class="muted small grow">Or tap the microphone on your keyboard and say it.</span>
    </div>
  </form>
`;

/* Recipes in words */

export const stars = ({ source }) =>
  source.rating
    ? html`<span class="stars" aria-label="Rated ${source.rating} out of 5">★ ${source.rating}</span>`
    : '';

/** The stars with the site they come from, since they are not DarsNest's own. */
export const ratingWithSource = ({ source }) =>
  source.rating ? html`${stars({ source })} on ${source.site}` : '';

export const costEach = (recipe) =>
  `${dollarsAndCents(recipe.homeCost / recipe.servingsEaten)} a person`;

export const timeLine = (recipe) =>
  `About ${durationLabel(recipe)}${recipe.wait ? `, plus ${recipe.wait}` : ''}`;

/** Shown when nothing has to be bought: whether there are still staples to check. */
export function coveredLabel(recipe) {
  const count = staplesToCheck([recipe]).length;
  return count
    ? `Check ${countOf(count, 'staple')}`
    : html`<span class="positive">Nothing to buy</span>`;
}

export const purchaseLabel = (recipe, { missing }) =>
  missing.length ? `Buy ${missing.length}` : coveredLabel(recipe);

/** Foods to buy, with "more" before those that are partly at home. */
export const foodsToBuy = ({ missing, topUps }) =>
  missing.map((food) => (food in topUps ? `more ${food}` : food));

/** Why a recipe is a good choice: what it uses up and what it still needs. */
export function reasonFor(recipe, usage) {
  const { expiring, missing, cost } = usage;
  const staples = staplesToCheck([recipe]);
  const reasons = [];
  if (expiring.length) {
    const isPlural = expiring.length > 1 || expiring[0].endsWith('s');
    reasons.push(
      `Uses the ${listWords(expiring.slice(0, 3))} before ${isPlural ? 'they go' : 'it goes'} off.`,
    );
  }
  if (missing.length) {
    const needed = missing.length > 3 ? `${missing.length} things` : listWords(foodsToBuy(usage));
    reasons.push(`You need to buy ${needed}, ${aboutDollars(cost)}.`);
  } else {
    reasons.push(
      `${staples.length ? 'The main ingredients are' : 'Everything is'} in your kitchen.`,
    );
  }
  if (staples.length) reasons.push(`Check that you have ${nameStaples(staples)}.`);
  return reasons.join(' ');
}

/** The dry mix behind a recipe. It is made once, so its amounts stay as written. */
export const mixJar = ({ name, makes, keeps, amounts, steps }) => html`
  <section class="note stack stack--tight">
    <h3 class="section-title">First, a jar of ${name.toLowerCase()}</h3>
    <p class="small"><b>Makes:</b> ${makes}. Skip this if you have some left.</p>
    <ul class="jar-list">${amounts.map((amount) => html`<li>${amount}</li>`)}</ul>
    <ol class="jar-list">${steps.map((step) => html`<li>${step}</li>`)}</ol>
    <p class="small"><b>Keep it:</b> ${keeps}.</p>
  </section>
`;

export const costSummary = (recipe) => html`
  <p class="cost">
    <b>${dollarsAndCents(recipe.homeCost / recipe.servingsEaten)}</b> a person,
    ${aboutDollars(recipe.homeCost)} for ${peopleCount(recipe.servingsEaten)}
  </p>
  <p class="muted small">
    Counts only the food that goes in the dish. Full packages cost more at the store. Estimated from
    average US prices.
  </p>
`;

/** A recipe to choose from a grid. `action` is the click handler. */
export function recipeCard(recipe, action, { date, meal = 'dinner' } = {}) {
  const { missing, cost } = assess(recipe, date);
  const shopping = missing.length
    ? `Buy ${missing.length} for ${costLabel(cost)}`
    : coveredLabel(recipe);
  return html`
    <button class="card" data-click="${action}" data-recipe="${recipe.id}" data-meal="${meal}"
      ${date ? html`data-date="${date}"` : ''}>
      ${plate(recipe)}
      <b>${recipe.name}</b>
      <span class="small positive">${costEach(recipe)}</span>
      <span class="small muted">${shopping}, ${durationLabel(recipe)}</span>
    </button>
  `;
}

/* Notes about safety */

export function conflictFlag(recipe) {
  const conflicts = describeConflicts(conflictsAtHome(recipe));
  return conflicts
    ? html`<span class="flag small"><b>${capitalize(conflicts)}.</b> You leave that out.</span>`
    : '';
}

/** Shown while planned meals hold something the household leaves out. */
export function conflictNote() {
  const count = conflictingMeals().length;
  if (!count) return '';
  const isOne = count === 1;
  const isOnWeek = isShowing('week');
  const marked = isOne ? 'It is marked below.' : 'They are marked below.';
  return html`
    <div class="warning conflict-note">
      <p>
        <b>${isOne ? 'One planned meal has' : `${count} planned meals have`} something you leave out.</b>
        ${isOnWeek ? marked : 'Nothing was taken out of your plan.'}
      </p>
      <div class="row row--wrap">
        ${!isOnWeek && html`<a class="button button--secondary" href="#week">Show me</a>`}
        <button class="button button--secondary" data-click="replace-conflicts">
          Replace ${isOne ? 'it' : 'them'}
        </button>
      </div>
    </div>
  `;
}

export function labelNote(recipe) {
  const unknown = unknownAvoided(household(), recipes);
  const suspects = avoidedBy(household())
    .map((allergen) => ({ allergen, products: labelsToRead(recipe, allergen, foods) }))
    .filter(({ products }) => products.length)
    .map(
      ({ allergen, products }) =>
        `${allergenLabel(allergen)} in ${listWords(products.map((name) => name.toLowerCase()))}`,
    );
  return html`
    <p class="safety-note small">
      <b>Check every label.</b> DarsNest looks at the ingredients in a recipe, not the products you
      buy. It can miss allergens and cross-contact. Do not rely on it for a food allergy or a
      medical diet.
      ${suspects.length > 0 && `Some brands of these have what you leave out: ${suspects.join('; ')}.`}
      ${unknown.length > 0 && html`<b>Not checked: ${listWords(unknown)}.</b> No recipe uses that word.`}
    </p>
  `;
}

export function temperatureNote(recipe) {
  const temperatures = temperaturesFor(recipe);
  if (!temperatures.length) return '';
  return html`
    <div class="safety-note temperatures small">
      <b>Cooking temperatures</b>
      <ul>${temperatures.map(
        ({ item, target }) => html`<li><span>${item}</span><b>${target}</b></li>`,
      )}</ul>
      <span>
        Use a food thermometer in the thickest part. Source:
        <a href="${TEMPERATURE_SOURCE}" target="_blank" rel="noopener">FoodSafety.gov</a>
      </span>
    </div>
  `;
}

/** Shown when tonight's dinner would be ready too late. */
export function lateNote(recipe) {
  if (fitsTonight(recipe)) return '';
  const now = new Date();
  const ready = new Date(now.getTime() + minutesUntilReady(recipe) * 60_000);
  const time = ready.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const when = ready.getDate() === now.getDate() ? `around ${time}` : 'tomorrow';
  const { wait } = recipe;
  return html`
    <div class="note stack stack--tight">
      <p>
        <b>This one may be too late for tonight.</b>
        It takes ${durationLabel(recipe)}${wait && ` plus ${wait}`}, so it would be ready
        ${when}${wait && ', unless you already started it'}.
      </p>
      <button class="button button--secondary" data-click="pick-another-dinner">
        Find something quicker
      </button>
    </div>
  `;
}

/* Meals in the plan */

const recipeLink = (recipe) =>
  html`<button class="link link--inline" data-click="open-recipe" data-recipe="${recipe.id}">${recipe.name}</button>`;

/** The sides of a dinner, in a sentence. */
export function sidesLine(date) {
  if (cookedEntry(date, 'dinner') || isEatingOut(date)) return '';
  const sides = sidesFor(date);
  return html`
    <p class="small">
      ${sides.length > 0 && html`With ${joinMarkup(sides.map(recipeLink))}.`}
      <button class="link link--inline" data-click="choose-side" data-date="${date}">
        ${sides.length ? 'Add another side' : 'Add a side'}
      </button>
    </p>
    ${sides.map(conflictFlag)}
  `;
}

const mealRowFrame = ({ recipe, label, details, button }) => html`
  <div class="meal-row">
    <button class="thumbnail" data-click="open-recipe" data-recipe="${recipe.id}" tabindex="-1"
      aria-hidden="true">${plate(recipe)}</button>
    <div>
      <span class="small muted">${label}</span>
      <button class="meal-row__name" data-click="open-recipe" data-recipe="${recipe.id}">${recipe.name}</button>
      <span class="small">${details}</span>
    </div>
    ${button}
  </div>
`;

/**
 * A breakfast or lunch on one line.
 *
 * @param {{ showEmpty?: boolean }} [options] Whether an open meal gets a row to fill it in
 */
export function mealRow(date, meal, shopping, { showEmpty = false } = {}) {
  const cooked = cookedEntry(date, meal);
  const recipe = recipeById(cooked?.recipeId ?? plannedId(date, meal));
  const label = capitalize(meal);
  if (!recipe) {
    return (
      showEmpty &&
      html`<button class="meal-row meal-row--empty" data-click="choose-meal" data-date="${date}" data-meal="${meal}">
        <span class="thumbnail">${emptyPlate('+')}</span>
        <span><b>${label}</b><br><span class="small muted">Pick something</span></span>
      </button>`
    );
  }
  return mealRowFrame({
    recipe,
    label,
    details: cooked
      ? html`<span class="positive">Cooked</span>`
      : html`${purchaseLabel(recipe, shopping.usageFor(date, meal))}, ${durationLabel(recipe)}${conflictFlag(recipe)}`,
    button:
      !cooked &&
      html`<button class="link" data-click="choose-meal" data-date="${date}" data-meal="${meal}"
        aria-label="Change ${meal}, ${mealDayLabel(date, meal)}">Change</button>`,
  });
}

export const sideRow = (date, recipe, shopping) =>
  mealRowFrame({
    recipe,
    label: 'With dinner',
    details: html`${purchaseLabel(recipe, shopping.usageFor(date, recipe.id))}, ${durationLabel(recipe)}${conflictFlag(recipe)}`,
    button: html`<button class="link" data-click="remove-side" data-recipe="${recipe.id}" data-date="${date}"
      aria-label="Remove ${recipe.name}, ${mealDayLabel(date, 'dinner')}">Remove</button>`,
  });

export const progressBar = (count, current) => html`
  <div class="progress" role="img" aria-label="Step ${current + 1} of ${count}">
    ${Array.from({ length: count }, (_, i) => html`<i class="${i <= current ? 'is-done' : ''}"></i>`)}
  </div>
`;

export const servings = (count) => countOf(count, 'serving');
export const things = (count) => countOf(count, 'thing');
export const mealsLabel = (count) => `${count} ${plural(count, 'meal')}`;
