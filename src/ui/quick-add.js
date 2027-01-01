/** Adding food by tapping a photo or typing a list, on the pantry page and during setup. */
import { commonFoods, shelves } from '../data/quick-add.js';
import { foodTitle, foods, isFood, quantityLabel } from '../domain/catalog.js';
import { parseFoods } from '../domain/food-parser.js';
import { totalInPantry } from '../domain/pantry.js';
import { dialogs } from '../lib/dom.js';
import { html } from '../lib/html.js';
import { listWords, round2 } from '../lib/text.js';
import { addToPantry, markUndo, store } from '../state/store.js';
import { foodPhoto } from './components.js';
import { on } from './events.js';
import { refresh, saveKitchen } from './screen.js';
import { refreshSetup } from './setup.js';
import { toast } from './toast.js';

const COMMON = 'Common';
const COMMON_COUNT = 12;
const MOST_USED_COUNT = 6;
/** Added this often, a food counts as one the household always buys. */
const OFTEN = 3;

let shelf = COMMON;

/** What the household adds most, followed by what most households have. */
function commonShelf() {
  const { timesAdded } = store.kitchen;
  const mostUsed = Object.keys(timesAdded)
    .filter((food) => timesAdded[food] >= OFTEN && isFood(food) && foods[food].photo)
    .sort((a, b) => timesAdded[b] - timesAdded[a])
    .slice(0, MOST_USED_COUNT);
  return [...new Set([...mostUsed, ...commonFoods])].slice(0, COMMON_COUNT);
}

const foodsOn = (name) =>
  name === COMMON
    ? commonShelf()
    : Object.keys(foods)
        .filter((food) => foods[food].shelf === name && foods[food].photo)
        .sort();

function foodButton(food) {
  const quantity = totalInPantry(food);
  return html`
    <button data-click="quick-add" data-food="${food}" class="${quantity ? 'is-in-pantry' : ''}">
      ${foodPhoto(food)}
      <b>${foodTitle(food)}</b>
      <span class="small ${quantity ? 'positive' : 'muted'}">${
        quantity
          ? `Have ${quantityLabel(food, quantity)}`
          : `Add ${quantityLabel(food, foods[food].packSize)}`
      }</span>
    </button>
  `;
}

export const quickAdd = () => html`
  <div>
    <div class="chips" id="shelves" data-keep-scroll>
      ${shelves.map(
        (name) =>
          html`<button class="chip" data-click="open-shelf" data-shelf="${name}" aria-pressed="${String(name === shelf)}">${name}</button>`,
      )}
    </div>
    <div class="quick-add">${foodsOn(shelf).map(foodButton)}</div>
  </div>
`;

const isInSetup = () => dialogs.setup.open;

/** Redraws whichever screen is showing the photos. */
function refreshScreen() {
  if (isInSetup()) {
    saveKitchen();
    refreshSetup();
  } else {
    refresh();
  }
}

function keepOtherItem(name) {
  const { otherItems } = store.kitchen;
  const isKnown = otherItems.some((other) => other.toLowerCase() === name.toLowerCase());
  if (!isKnown) otherItems.push(name);
}

const describe = ({ food, quantity, unknown }) => {
  if (unknown) return unknown.toLowerCase();
  const title = foodTitle(food).toLowerCase();
  return foods[food].staple ? title : `${title} (${quantityLabel(food, quantity)})`;
};

on('click', {
  'open-shelf'(data) {
    shelf = data.shelf;
    refreshScreen();
  },
  'quick-add'({ food }) {
    markUndo();
    addToPantry(food, foods[food].packSize);
    refreshScreen();
    toast(`${foodTitle(food)} added`, { canUndo: !isInSetup() });
  },
});

on('submit', {
  'add-foods'(_, form) {
    const items = parseFoods(form.elements[0].value);
    if (!items.length) return;
    markUndo();
    for (const { food, quantity, useBy, unknown } of items) {
      if (food) addToPantry(food, round2(quantity), useBy);
      else keepOtherItem(unknown);
    }
    refreshScreen();
    const names = items.slice(0, 3).map(describe);
    if (items.length > 3) names.push(`${items.length - 3} more`);
    toast(`Added ${listWords(names)}`, { canUndo: !isInSetup() });
  },
});
