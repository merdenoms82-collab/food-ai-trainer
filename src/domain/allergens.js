import { avoidFillers, avoidWords } from '../data/avoid-words.js';
import { listWords } from '../lib/text.js';

/**
 * Works out what a recipe holds. It errs on the side of caution: anything that usually holds
 * an allergen counts as holding it.
 */

export const DIETS = [
  { id: 'any', label: 'We eat everything', excludes: [] },
  { id: 'fish', label: 'Fish, no meat', excludes: ['meat'] },
  { id: 'veg', label: 'Vegetarian', excludes: ['meat', 'fish', 'shellfish'] },
  {
    id: 'vegan',
    label: 'Vegan',
    excludes: ['meat', 'fish', 'shellfish', 'milk', 'eggs', 'honey'],
  },
];

export const AVOIDABLE = [
  { id: 'peanuts', label: 'Peanuts' },
  { id: 'nuts', label: 'Tree nuts' },
  { id: 'milk', label: 'Dairy' },
  { id: 'eggs', label: 'Eggs' },
  { id: 'wheat', label: 'Wheat and gluten' },
  { id: 'soy', label: 'Soy' },
  { id: 'sesame', label: 'Sesame' },
  { id: 'fish', label: 'Fish' },
  { id: 'shellfish', label: 'Shellfish' },
  { id: 'pork', label: 'Pork' },
  { id: 'beef', label: 'Beef' },
];

export const allergenLabel = (id) =>
  AVOIDABLE.find((choice) => choice.id === id)?.label.toLowerCase() ?? id;

/** Words in the recipe text that give an allergen away. */
const MENTIONS = {
  milk: /\b(ranch|milk|butter|cream|cheese|yogurt|parmesan|mozzarella|feta|cheddar|ghee)\b/i,
  eggs: /\beggs?\b|mayonnaise|meringue|brioche|hawaiian|hollandaise|aioli|ranch dressing/i,
  fish: /\b(fish|anchov\w+|salmon|tuna|cod|tilapia|worcestershire)\b/i,
  shellfish: /\b(shrimps?|prawns?|crab|clams?|mussels?|oyster|scallops?|lobster)\b/i,
  nuts: /\b(almonds?|walnuts?|pecans?|cashews?|pistachios?|hazelnuts?|pine nuts?)\b/i,
  peanuts: /\bpeanuts?\b/i,
  wheat:
    /\b(flour|bread|panko|breadcrumbs?|beer|ale|cooking wine|black vinegar|farro|barley|puff pastry)\b/i,
  soy: /\b(ranch|soy|tofu|miso)\b/i,
  sesame: /sesame|tahini|everything bagel|za.atar|hummus/i,
  pork: /\b(bacon|pancetta|prosciutto|ham|pork|chorizo|pepperoni|salami|sausages?|guanciale|refried)\b/i,
};
const BEEF_LABEL = /\b(beef|steak|lamb|pastrami|bouillon)\b/i;

/** Names that would set off the patterns above without holding the allergen. */
const withoutLookalikes = (text) =>
  text
    .replace(/peanut butter/gi, 'peanut')
    .replace(/almond (butter|milk)/gi, 'almond')
    .replace(
      /coconut (milk|cream|butter)|cream of tartar|butternut|cornbread|flour tortillas?|corn flour|rice noodles/gi,
      ' ',
    );

/** @returns {Set<import('../types.js').Allergen>} */
export function findAllergens({ name, ingredients, steps }, foods) {
  const found = new Set();
  for (const { food, label } of ingredients) {
    const isVegetableBroth = /broth/.test(food) && /vegetable/i.test(label);
    for (const allergen of foods[food].contains ?? []) {
      if (!(isVegetableBroth && ['meat', 'beef'].includes(allergen))) found.add(allergen);
    }
    if (!isVegetableBroth && BEEF_LABEL.test(label) && !/baking/i.test(label)) {
      found.add(/lamb$/i.test(label) ? 'meat' : 'beef');
    }
  }

  const written = ingredients.flatMap(({ label, measure }) => [label, measure]);
  const text = withoutLookalikes([name, ...written, ...steps].join(' . '));
  for (const [allergen, pattern] of Object.entries(MENTIONS)) {
    if (pattern.test(text)) found.add(allergen);
  }
  if (found.has('pork') || found.has('beef')) found.add('meat');
  return found;
}

export function findPossibleAllergens({ ingredients }, foods, certain) {
  const often = ingredients.flatMap(({ food }) => foods[food].oftenContains ?? []);
  return new Set(often.filter((allergen) => !certain.has(allergen)));
}

/** A typed word as a pattern that matches singular and plural. */
function wordPattern(word) {
  const stem = word
    .replace(/ies$/, 'y')
    .replace(/(oes|s)$/, (ending) => (ending === 'oes' ? 'o' : ''));
  const escaped = stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return { word: escaped, pattern: new RegExp(`\\b${escaped}`, 'i') };
}

/**
 * Reads the free-text leave-outs. Words for an allergen count as that allergen, the same as
 * its button. The rest are looked up in the recipes.
 *
 * @returns {{ typed: string, excludes: string[], word?: string, pattern?: RegExp }[]}
 */
export function readAlsoAvoid({ alsoAvoid }) {
  return alsoAvoid
    .toLowerCase()
    .replace(/[’']/g, '')
    .split(/[,;.\n/&+]|\b(?:and|or)\b/)
    .map((entry) => entry.replace(/-/g, ' ').replace(avoidFillers, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .map((typed) => {
      const matches = avoidWords.filter(({ pattern }) => pattern.test(typed));
      const excludes = matches.flatMap((entry) => entry.excludes);
      const alsoNamed = matches.find(({ word }) => word)?.word;
      return excludes.length
        ? {
            typed,
            excludes: [...new Set(excludes)],
            ...(alsoNamed ? wordPattern(alsoNamed) : {}),
          }
        : { typed, excludes, ...wordPattern(typed) };
    });
}

/** Typed words that are looked up in the recipe text. */
export const alsoAvoidPatterns = (household) =>
  readAlsoAvoid(household).filter(({ pattern }) => pattern);

/** Allergens a household leaves out, by button or by typing them. */
export const avoidedBy = (household) => [
  ...new Set([...household.avoid, ...readAlsoAvoid(household).flatMap(({ excludes }) => excludes)]),
];

/** Everything a household leaves out, by diet or by choice. */
export const excludedBy = (household) => [
  ...new Set([
    ...DIETS.find((choice) => choice.id === household.diet).excludes,
    ...avoidedBy(household),
  ]),
];

/** Whether a recipe names a typed word, in its title, ingredients or steps. */
function mentions({ name, original: { ingredients, steps } }, { word, pattern }) {
  const neutral = (text) => text.replace(/olive oil/gi, 'oil');
  const names = neutral(
    [name, ...ingredients.flatMap(({ food, label }) => [food, label])].join(' . '),
  );
  // Nearly every recipe says "salt and pepper" somewhere in its steps.
  return pattern.test(word === 'pepper' ? names : names + neutral(steps.join(' ')));
}

/** Typed words that leave nothing out, because no recipe names them. */
export const unknownAvoided = (household, recipes) =>
  alsoAvoidPatterns(household)
    .filter((entry) => !recipes.some((recipe) => mentions(recipe, entry)))
    .map(({ typed }) => typed);

/**
 * Why a recipe does not suit a household. An empty list means it does.
 *
 * @returns {{ certain: string[], possible: string[] }}
 */
export function conflictsWith(recipe, household) {
  const certain = excludedBy(household)
    .filter((allergen) => recipe.allergens.has(allergen))
    .map(allergenLabel);
  const possible = avoidedBy(household)
    .filter((allergen) => recipe.possibleAllergens.has(allergen))
    .map(allergenLabel);

  for (const entry of alsoAvoidPatterns(household)) {
    if (mentions(recipe, entry)) certain.push(entry.word);
  }
  return { certain, possible };
}

export function suits(recipe, household) {
  const { certain, possible } = conflictsWith(recipe, household);
  return !certain.length && !possible.length;
}

/** "has dairy and may have soy" */
export function describeConflicts({ certain, possible }) {
  return [
    certain.length && `has ${listWords(certain)}`,
    possible.length && `may have ${listWords(possible)}`,
  ]
    .filter(Boolean)
    .join(' and ');
}

const SEASONING_MIX = /seasoning|stock|bouillon|curry powder|\branch\b|au jus/i;
const SEASONING_MIX_ALLERGENS = ['wheat', 'milk', 'soy'];
/** Sold as vegetable oil, often soybean. */
const VEGETABLE_OIL = /\b(vegetable|cooking|frying) oil|vegetable or canola oil/i;

/** Packaged foods in a recipe whose label is worth reading for one allergen. */
export function labelsToRead(recipe, allergen, foods) {
  const suspects = recipe.original.ingredients.filter(
    ({ food, label }) =>
      foods[food].mayContain?.includes(allergen) ||
      (SEASONING_MIX_ALLERGENS.includes(allergen) && SEASONING_MIX.test(label)) ||
      (allergen === 'soy' && VEGETABLE_OIL.test(label)),
  );
  const names = suspects.map(({ food, label }) =>
    SEASONING_MIX.test(label) || VEGETABLE_OIL.test(label) ? label.replace(/\s*\(.*/, '') : food,
  );
  return [...new Set(names)];
}
