import { foods, recipes } from './catalog.js';
import { round2 } from '../lib/text.js';

/** Batch sizes a recipe can be made in. */
export const BATCH_SIZES = [0.25, 0.5, 1, 1.5, 2, 3, 4];

const FRACTIONS = [
  [0, ''],
  [1 / 8, '1/8'],
  [1 / 4, '1/4'],
  [1 / 3, '1/3'],
  [1 / 2, '1/2'],
  [2 / 3, '2/3'],
  [3 / 4, '3/4'],
  [1, ''],
];
const SPOON_FRACTIONS = [0, 1 / 8, 1 / 4, 1 / 2, 3 / 4, 1];
const EPSILON = 1e-6;

/** 1.5 becomes "1 1/2", rounded to a measure a kitchen has. */
function toFraction(value) {
  let whole = Math.floor(value + EPSILON);
  const rest = value - whole;
  const [size, text] = FRACTIONS.reduce((best, option) =>
    Math.abs(option[0] - rest) < Math.abs(best[0] - rest) ? option : best,
  );
  if (size === 1) whole++;
  return [whole || '', text].filter(Boolean).join(' ') || '1/8';
}

/** Rounds to a measuring spoon. There is no third of a teaspoon. */
function toSpoon(value) {
  const whole = Math.floor(value + EPSILON);
  const rest = value - whole;
  const nearest = SPOON_FRACTIONS.reduce((best, option) =>
    Math.abs(option - rest) < Math.abs(best - rest) - EPSILON ? option : best,
  );
  return whole + nearest;
}

const parseFraction = (text) =>
  text.split(' ').reduce((sum, part) => {
    const [top, bottom = 1] = part.split('/');
    return sum + top / bottom;
  }, 0);

const SINGULAR = {
  cups: 'cup',
  cloves: 'clove',
  stalks: 'stalk',
  slices: 'slice',
  cans: 'can',
  packs: 'pack',
  heads: 'head',
  bunches: 'bunch',
  packets: 'packet',
  boxes: 'box',
  bags: 'bag',
  leaves: 'leaf',
  pints: 'pint',
  fillets: 'fillet',
  loaves: 'loaf',
  quarts: 'quart',
  sprigs: 'sprig',
  thighs: 'thigh',
  chops: 'chop',
  cubes: 'cube',
  tortillas: 'tortilla',
  racks: 'rack',
  patties: 'patty',
  cutlets: 'cutlet',
  balls: 'ball',
  rounds: 'round',
  glasses: 'glass',
  pieces: 'piece',
  piles: 'pile',
  eggs: 'egg',
  ladles: 'ladle',
  peppers: 'pepper',
  sheets: 'sheet',
  tablespoons: 'tablespoon',
  stems: 'stem',
  pizzas: 'pizza',
};
const PLURAL = Object.fromEntries(Object.entries(SINGULAR).map(([many, one]) => [one, many]));

/** Things that cannot be halved. */
const INDIVISIBLE =
  /^(cloves?|slices?|leaves|leaf|fillets?|thighs?|chops?|patt(y|ies)|cutlets?|balls?|rounds?|glass(es)?|pieces?|piles?|sprigs?|cubes?|tortillas?|eggs?|sheets?|stems?|pizzas?)$/;

const roundUp = (value) => Math.max(1, Math.ceil(value - EPSILON));

/**
 * Multiplies one written amount, such as "1/2 cup" or "2 to 3 tbsp", and moves to a smaller
 * or larger measure where that is easier to use.
 */
function scaleMeasure(from, to, unit, factor, indivisible = false) {
  let low = parseFraction(from) * factor;
  let high = to ? parseFraction(to) * factor : 0;

  if (!to) {
    const isCup = /^cups?$/.test(unit);
    if (isCup && low < 0.24) {
      low = Math.max(1, Math.round(low * 16));
      unit = 'tbsp';
    } else if (isCup && Math.abs(low - 0.375) < 0.03) {
      low = 6;
      unit = 'tbsp';
    }
    const inTablespoons = low / 1.5;
    if (unit === 'tbsp' && low < 0.9) {
      low *= 3;
      unit = 'tsp';
    } else if (
      unit === 'tsp' &&
      low >= 3 &&
      factor > 1 &&
      Math.abs(inTablespoons - Math.round(inTablespoons)) < 0.01
    ) {
      low /= 3;
      unit = 'tbsp';
    }
    if (unit === 'tsp' && low < 0.1) return 'a pinch';
  }

  const round = indivisible || INDIVISIBLE.test(unit) ? roundUp : unit === 'tsp' ? toSpoon : null;
  if (round) {
    low = round(low);
    high = high && round(high);
  }

  const lowText = toFraction(low);
  const highText = high && toFraction(high);
  const range = highText && highText !== lowText ? `${lowText} to ${highText}` : lowText;
  if (!unit) return range;
  return `${range} ${(high || low) > 1 ? PLURAL[unit] || unit : SINGULAR[unit] || unit}`;
}

const NUMBER = String.raw`(\d+ \d\/\d|\d+\/\d|\d+(?:\.\d+)?)`;
const INGREDIENT_UNIT =
  '(cups?|tsp|tbsp|oz|lb|cloves?|stalks?|slices?|cans?|packs?|heads?|bunch(?:es)?|packets?|box(?:es)?|bags?|leaves|pints?|fillets?|loa(?:f|ves)|sprigs?|thighs|chops|cubes?|tortillas|racks|peppers?|sheets|stems)';
const STEP_UNIT =
  '(cups?|tsp|tbsp|oz|lb|quarts?|garlic cloves?|bay lea(?:f|ves)|rosemary sprigs?|patties|cutlets|balls|rounds|glasses|pieces|piles|large pizzas|sprigs|ladles)';
const INGREDIENT_AMOUNT = new RegExp(`${NUMBER}(?: to ${NUMBER})?(?: ${INGREDIENT_UNIT}\\b)?`, 'g');
const STEP_AMOUNT = new RegExp(
  `${NUMBER}(?: (?:to|or) ${NUMBER})?( heaping)? ${STEP_UNIT}\\b`,
  'g',
);

/** A number that describes a size, such as the "15 oz" of "2 (15 oz) cans", stays as it is. */
const isPackageSize = (before, after, unit) =>
  (/^ ?-?inch|^ can\b|^ block|^(-|\/)/.test(after) && unit === 'oz') ||
  /^ inch|^ batch/.test(after) ||
  /\b(cans?|packets?|boxe?s?|each) \([^)]*$/.test(before) ||
  (/^ each/.test(after) && Boolean(unit));

export function scaleAmount(text, factor, indivisible) {
  const normalized = text.replace(/\d+\.\d+/g, (decimal) => toFraction(Number(decimal)));
  if (factor === 1) return normalized;
  return normalized
    .replace(INGREDIENT_AMOUNT, (match, from, to, unit, offset) => {
      const after = normalized.slice(offset + match.length);
      if (isPackageSize(normalized.slice(0, offset), after, unit)) return match;
      const scaled = scaleMeasure(from, to, unit || '', factor, indivisible);
      return scaled === 'a pinch' && /^ [a-z]/.test(after) ? `${scaled} of` : scaled;
    })
    .replace(/^1 (large |thin )slices/, '1 $1slice');
}

/** What follows an amount that is meant per piece or per batch, not in total. */
const PER_PIECE =
  /^(?: of)? ?(?:filling\b|batter|oil each|oil for each|each(?=[.,;)])|at a time|onto half|on each|sauce on|sauce over the dough|sauce, leaving|in it|slices of cheese and|can\b)/;

export function scaleStep(step, factor) {
  if (factor === 1) return step;
  return step
    .replace(STEP_AMOUNT, (match, from, to, heaping, unit, offset) => {
      if (PER_PIECE.test(step.slice(offset + match.length))) return match;
      const words = unit.split(' ');
      const scaled = scaleMeasure(from, to, words.pop(), factor);
      if (scaled === 'a pinch') return `${scaled} of`;
      const description = (heaping || '') + (words.length ? ` ${words.join(' ')}` : '');
      return description ? scaled.replace(/ ([a-z]+)$/, `${description} $1`) : scaled;
    })
    .replace(
      /\binto (\d+) and\b/g,
      (_, pieces) => `into ${Math.max(1, Math.ceil(pieces * factor))} and`,
    );
}

/** The smallest batch that feeds everyone. Quarter batches only suit very large recipes. */
export const defaultBatch = ({ source }, people) =>
  BATCH_SIZES.filter((size) => size >= 0.5 || source.servings >= 12).find(
    (size) => source.servings * size >= people - 0.01,
  ) || BATCH_SIZES.at(-1);

/** The least a plate costs out. Kept low, so savings are not oversold. */
const MINIMUM_PLATE_PRICE = { lunch: 9, breakfast: 7, side: 4, sauce: 1 };
const DEFAULT_PLATE_PRICE = 10;

const restaurantPlatePrice = ({ restaurantPrice, source, category }) =>
  Math.max(restaurantPrice / source.servings, MINIMUM_PLATE_PRICE[category] || DEFAULT_PLATE_PRICE);

/** Sizes every recipe for the household: amounts, steps and cost. */
export function scaleRecipes(people, batches) {
  for (const recipe of recipes) {
    const { original, source } = recipe;
    const batch = batches[recipe.id] || defaultBatch(recipe, people);
    recipe.batch = batch;
    recipe.servingsMade = Math.max(1, Math.round(source.servings * batch));
    recipe.servingsEaten = Math.min(people, recipe.servingsMade);
    recipe.ingredients = original.ingredients.map(({ food, amount, label, measure }) => {
      const isEgg = /^egg/.test(food) && foods[food].unit === 'whole';
      const scaled = amount * batch;
      return {
        food,
        amount: isEgg ? Math.ceil(scaled - EPSILON) : Math.round(scaled * 1000) / 1000,
        label,
        measure: scaleAmount(measure, batch, isEgg),
      };
    });
    recipe.steps = original.steps.map((step) => scaleStep(step, batch));
    recipe.restaurantCost = round2(restaurantPlatePrice(recipe) * recipe.servingsEaten);
    recipe.homeCost = round2((original.homeCost / source.servings) * recipe.servingsEaten);
  }
}

/** How many more dinners are left after everyone has eaten. */
export const leftoverDinners = (recipe) =>
  Math.floor(recipe.servingsMade / recipe.servingsEaten) - 1;

export function durationLabel({ minutes }) {
  if (minutes < 90) return `${minutes} min`;
  const halfHours = Math.round(minutes / 30);
  return `${halfHours % 2 ? `${Math.floor(halfHours / 2)} 1/2` : halfHours / 2} hours`;
}
