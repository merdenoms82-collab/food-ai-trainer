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

/** Everything a household leaves out, by diet or by choice. */
export const excludedBy = ({ diet, avoid }) => [
  ...new Set([...DIETS.find((choice) => choice.id === diet).excludes, ...avoid]),
];

/** The free-text leave-outs as patterns, matching singular and plural. */
export const alsoAvoidPatterns = ({ alsoAvoid }) =>
  alsoAvoid
    .toLowerCase()
    .split(/[,;\n]|\band\b/)
    .map((word) => word.trim())
    .filter((word) => word.length > 2)
    .map((word) => {
      const stem = word
        .replace(/ies$/, 'y')
        .replace(/(oes|s)$/, (ending) => (ending === 'oes' ? 'o' : ''));
      const escaped = stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return { word: escaped, pattern: new RegExp(`\\b${escaped}`, 'i') };
    });

/**
 * Why a recipe does not suit a household. An empty list means it does.
 *
 * @returns {{ certain: string[], possible: string[] }}
 */
export function conflictsWith(recipe, household) {
  const certain = excludedBy(household)
    .filter((allergen) => recipe.allergens.has(allergen))
    .map(allergenLabel);
  const possible = household.avoid
    .filter((allergen) => recipe.possibleAllergens.has(allergen))
    .map(allergenLabel);

  const { ingredients, steps } = recipe.original;
  const neutral = (text) => text.replace(/olive oil/gi, 'oil');
  const names = neutral(
    [recipe.name, ...ingredients.flatMap(({ food, label }) => [food, label])].join(' . '),
  );
  const everything = names + neutral(steps.join(' '));
  for (const { word, pattern } of alsoAvoidPatterns(household)) {
    // Nearly every recipe says "salt and pepper" somewhere in its steps.
    if (pattern.test(word === 'pepper' ? names : everything)) certain.push(word);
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
