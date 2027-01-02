import { foodTitle, foods, quantityLabel } from '../../domain/catalog.js';
import { foodsInRecipes, stepFor } from '../../domain/pantry.js';
import { USE_SOON_DAYS } from '../../domain/shopping.js';
import { byUseBy, daysFromToday, daysLeft, useByLabel } from '../../lib/dates.js';
import { $, render } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { dollars, round2 } from '../../lib/text.js';
import { markUndo, store } from '../../state/store.js';
import { addFoodForm, things } from '../components.js';
import { on } from '../events.js';
import { quickAdd } from '../quick-add.js';
import { goTo, refresh } from '../screen.js';
import { closeSheet, openSheet } from '../sheet.js';
import { toast } from '../toast.js';
import { expiredNote } from './tonight.js';

const TRACE = 1e-6;
/** A pantry this long gets a search field. */
const SEARCH_FROM = 10;

const view = {
  /** @type {'home' | 'add'} */
  side: 'home',
  query: '',
};

const pantryRow = (usedFoods) => (item) => {
  const { food, quantity, useBy } = item;
  const index = store.kitchen.pantry.indexOf(item);
  const isUrgent = useBy && daysLeft(useBy) < 2;
  return html`
    <li>
      <span class="grow">
        <b>${foodTitle(food)}</b><br>
        <button class="date-button small ${isUrgent ? 'urgent' : 'muted'}" data-click="edit-use-by" data-index="${index}"
          aria-label="Change the use-by date of ${food}">${useBy ? useByLabel(useBy) : 'Add a use-by date'}</button>
        ${!usedFoods.has(food) && html`<span class="small muted">Not used in any recipe here</span>`}
      </span>
      <span class="stepper">
        <button data-click="use-less" data-index="${index}" aria-label="Less ${food}">−</button>
        <span>${quantityLabel(food, quantity)}</span>
        <button data-click="add-more" data-index="${index}" aria-label="More ${food}">+</button>
      </span>
    </li>
  `;
};

const pantryGroup = (title, items, usedFoods) =>
  items.length > 0 && html`<h3>${title}</h3><ul>${items.map(pantryRow(usedFoods))}</ul>`;

const otherGroup = (names, isMatch) =>
  names.some(isMatch) &&
  html`
    <h3>Also at home</h3>
    <p class="muted small">No DarsNest recipe uses these yet.</p>
    <ul>${names.map(
      (name, index) =>
        isMatch(name) &&
        html`<li>
        <b class="grow">${name}</b>
        <button class="link" data-click="remove-other" data-index="${index}" aria-label="Remove ${name}">Remove</button>
      </li>`,
    )}</ul>
  `;

const addFoodSide = () => html`
  <div class="panel">
    <h2>What do you have?</h2>
    <p>Type it like a list. Amounts are optional.</p>
    ${addFoodForm('pantry-list')}
  </div>
  <section class="stack stack--tight">
    <div>
      <h2>Quick add</h2>
      <p class="muted small">Tap a picture to add a usual pack. Tap again for more.</p>
    </div>
    ${quickAdd()}
    <p class="muted small">
      Photos from Pexels.
      <button class="link link--inline" data-click="open-food-photos">See each photo</button>
    </p>
  </section>
`;

function pantryList() {
  const { pantry, otherItems } = store.kitchen;
  const query = view.query.trim().toLowerCase();
  const isMatch = (name) => name.toLowerCase().includes(query);
  const items = pantry
    .filter(({ food, quantity }) => quantity > TRACE && isMatch(food))
    .sort(byUseBy);
  const isExpired = ({ useBy }) => daysLeft(useBy) < 0;
  const isSoon = (item) => !isExpired(item) && daysLeft(item.useBy) <= USE_SOON_DAYS;
  const usedFoods = foodsInRecipes();
  if (!items.length && !otherItems.some(isMatch)) {
    return html`<p class="muted">${
      query ? `No ${view.query.trim()} at home.` : 'Nothing here yet. Tap Add food to start.'
    }</p>`;
  }
  return html`
    ${!query && expiredNote()}
    ${pantryGroup('Past its date', items.filter(isExpired), usedFoods)}
    ${pantryGroup('Use soon', items.filter(isSoon), usedFoods)}
    ${pantryGroup(
      'Fresh',
      items.filter((item) => item.useBy && !isSoon(item) && !isExpired(item)),
      usedFoods,
    )}
    ${pantryGroup(
      'Cupboard',
      items.filter(({ useBy }) => !useBy),
      usedFoods,
    )}
    ${otherGroup(otherItems, isMatch)}
  `;
}

const homeSide = (count) => html`
  ${
    count >= SEARCH_FROM &&
    html`<input class="field" id="pantry-search" type="search" placeholder="Find a food"
      aria-label="Find a food at home" value="${view.query}" data-input="search-pantry">`
  }
  <div class="list" id="pantry-items">${pantryList()}</div>
`;

export function pantryPage() {
  const { pantry, otherItems } = store.kitchen;
  const items = pantry.filter(({ quantity }) => quantity > TRACE);
  const count = items.length + otherItems.length;
  if (count < SEARCH_FROM) view.query = '';
  const value = items.reduce(
    (sum, { food, quantity }) => sum + (quantity * foods[food].price) / foods[food].packSize,
    0,
  );
  return html`
    <div class="page container">
      <div>
        <h1>About ${dollars(value)} of food at home</h1>
        <p class="muted page__intro">
          ${things(count)}, soonest to go first. Oils, spices and other
          staples are checked on the Shop page.
        </p>
      </div>
      <div class="segmented segmented--two" role="group" aria-label="Pantry">
        ${[
          ['home', 'At home'],
          ['add', 'Add food'],
        ].map(
          ([side, label]) =>
            html`<button data-click="show-pantry-side" data-side="${side}" aria-pressed="${String(side === view.side)}">${label}</button>`,
        )}
      </div>
      ${view.side === 'add' ? addFoodSide() : homeSide(count)}
    </div>
  `;
}

/* Use-by dates */

const USE_BY_CHOICES = [
  [0, 'Today'],
  [2, '2 days'],
  [4, '4 days'],
  [7, 'A week'],
  [14, '2 weeks'],
  ['', 'No date'],
];

function useBySheet(index) {
  const { food, useBy } = store.kitchen.pantry[index];
  const { shelfLife } = foods[food];
  return html`
    <h2>${foodTitle(food)}: use by</h2>
    <label for="use-by">Date on the package
      <input class="field" type="date" id="use-by" data-change="use-by" data-index="${index}" value="${useBy ?? ''}">
    </label>
    <div class="chips chips--wrap">${USE_BY_CHOICES.map(
      ([days, label]) =>
        html`<button class="chip" data-click="set-use-by" data-days="${days}" data-index="${index}">${label}</button>`,
    )}</div>
    ${shelfLife && html`<p class="muted small">DarsNest guesses ${shelfLife} days for this when you add it.</p>`}
    <button class="button button--secondary" data-click="all-gone" data-index="${index}">It is all gone</button>
  `;
}

function setUseBy(index, date) {
  const item = store.kitchen.pantry[index];
  markUndo();
  item.useBy = date;
  closeSheet();
  refresh();
  const label = date ? useByLabel(date).toLowerCase() : 'no date';
  toast(`${foodTitle(item.food)}: ${label}`, { canUndo: true });
}

/* Photo credits */

const foodPhotosSheet = () => html`
  <h2>Food photos</h2>
  <p class="muted">
    All from Pexels, free to use. Some show the food cooked or a close match. Always go by the label
    on your own package.
  </p>
  <ul class="photo-list">${Object.keys(foods)
    .filter((food) => foods[food].photo)
    .sort()
    .map(
      (food) =>
        html`<li><a href="https://www.pexels.com/photo/${foods[food].photo.pexelsId}/" target="_blank" rel="noopener">${foodTitle(food)}</a></li>`,
    )}</ul>
`;

on('click', {
  'use-less'({ index }) {
    const { pantry } = store.kitchen;
    const item = pantry[index];
    markUndo();
    const step = item.quantity <= 0.5 ? 1 : stepFor(item.food);
    item.quantity = round2(item.quantity - step);
    const isGone = item.quantity <= 0;
    if (isGone) pantry.splice(index, 1);
    refresh();
    if (isGone) toast(`${foodTitle(item.food)} removed`, { canUndo: true });
  },
  'all-gone'({ index }) {
    markUndo();
    const [{ food }] = store.kitchen.pantry.splice(index, 1);
    closeSheet();
    refresh();
    toast(`${foodTitle(food)} removed`, { canUndo: true });
  },
  'add-more'({ index }) {
    const item = store.kitchen.pantry[index];
    item.quantity = round2(item.quantity + stepFor(item.food));
    refresh();
  },
  'remove-other'({ index }) {
    markUndo();
    const [name] = store.kitchen.otherItems.splice(index, 1);
    refresh();
    toast(`${name} removed`, { canUndo: true });
  },
  'edit-use-by': ({ index }) => openSheet(useBySheet(index)),
  'set-use-by': ({ days, index }) =>
    setUseBy(index, days === '' ? null : daysFromToday(Number(days))),
  'open-food-photos': () => openSheet(foodPhotosSheet()),
  'show-pantry-side'({ side }) {
    view.side = side;
    refresh();
  },
  'go-to-add-food'() {
    view.side = 'add';
    goTo('pantry');
    window.addEventListener('hashchange', () => $('#pantry-list')?.focus(), { once: true });
  },
});

on('input', {
  'search-pantry'(_, { value }) {
    view.query = value;
    render($('#pantry-items'), pantryList());
  },
});

on('change', {
  'use-by'({ index }, { value }) {
    if (value) setUseBy(index, value);
  },
});
