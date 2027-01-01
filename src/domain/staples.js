/**
 * Oils, spices, sauces and fresh herbs that recipes use a little of. They are not counted in
 * the pantry. Each one is asked about once, and then taken to be at home until someone is out.
 */
import { listWords } from '../lib/text.js';
import { store } from '../state/store.js';
import { foodTitle, foods } from './catalog.js';

/** Recorded under one food in the catalog, but bought as different things. */
const NAMED_BY_LABEL = ['spice', 'vinegar'];
/** Not worth asking about. */
const IN_EVERY_KITCHEN = /^(sea |kosher |coarse |flaky |ground )?(black )?(salt|pepper)$/i;
const NOT_NEEDED = /optional|\bif\b/i;

/** @typedef {{ key: string, name: string, food: string, price: number }} Staple */

/** The staples behind one line of a recipe. "Cumin & Oregano" is two. @returns {Staple[]} */
export function staplesIn({ food, label }) {
  if (!foods[food].staple || NOT_NEEDED.test(label)) return [];
  const { price } = foods[food];
  if (!NAMED_BY_LABEL.includes(food)) return [{ key: food, name: foodTitle(food), food, price }];
  const plain = label.replace(/\s*\(.*?\)/g, '').replace(/, (to|for|plus) .*$/i, '');
  const names = food === 'spice' ? plain.split(/,\s*|\s+(?:&|and)\s+/) : [plain];
  return names
    .map((name) => name.trim())
    .filter((name) => name && !IN_EVERY_KITCHEN.test(name))
    .map((name) => ({ key: `${food}:${name.toLowerCase()}`, name, food, price }));
}

/** The staples one line of the shopping list stands for. Older lines can name several spices. */
function keysOf({ staple }) {
  const [food, label] = staple?.split(':') ?? [];
  if (!label || !foods[food]) return staple ? [staple] : [];
  return staplesIn({ food, label }).map(({ key }) => key);
}

export const isStapleListed = ({ key }) =>
  store.kitchen.extras.some((extra) => keysOf(extra).includes(key));

const isStapleAtHome = ({ key, food }) =>
  Boolean(store.kitchen.staples[key]) ||
  (!NAMED_BY_LABEL.includes(food) && store.kitchen.pantry.some((item) => item.food === food));

/** Staples nobody has said anything about yet, with the recipes that need them. */
export function staplesToCheck(recipes) {
  /** @type {Map<string, Staple & { usedIn: string[] }>} */
  const unknown = new Map();
  for (const { name, ingredients } of recipes) {
    for (const staple of ingredients.flatMap(staplesIn)) {
      if (isStapleAtHome(staple) || isStapleListed(staple)) continue;
      const entry = unknown.get(staple.key) ?? { ...staple, usedIn: [] };
      if (!entry.usedIn.includes(name)) entry.usedIn.push(name);
      unknown.set(staple.key, entry);
    }
  }
  return [...unknown.values()];
}

export function haveStaple(key) {
  const { kitchen } = store;
  kitchen.staples[key] = true;
  kitchen.extras = kitchen.extras.filter((extra) => !keysOf(extra).includes(key));
}

/** Marks everything on a line of the shopping list as being at home. */
export const haveExtra = (staple) => keysOf({ staple }).forEach(haveStaple);

export function buyStaple(staple) {
  const { kitchen } = store;
  delete kitchen.staples[staple.key];
  if (!isStapleListed(staple)) kitchen.extras.push({ name: staple.name, staple: staple.key });
}

/** What a staple on the shopping list costs. Other things people type have no price. */
export const stapleCost = ({ staple }) => (staple ? (foods[staple.split(':')[0]]?.price ?? 0) : 0);

const NAMED = 3;
/** "soy sauce, honey and 2 more" */
export function nameStaples(staples) {
  const names = staples.map(({ name }) => name.toLowerCase());
  return names.length > NAMED
    ? listWords([...names.slice(0, NAMED - 1), `${names.length - NAMED + 1} more`])
    : listWords(names);
}
