/** Reads an ingredient line of a family recipe, such as "2 lb ground beef, browned". */
import { recipeDescriptors } from '../data/food-vocabulary.js';
import { capitalize } from '../lib/text.js';
import { addCustomFood, foods, isFood } from './catalog.js';
import { findFood, readNumber, readUnit } from './food-parser.js';

const SEASONING =
  /\b(salt|pepper|paprika|cumin|oregano|thyme|rosemary|cinnamon|chili powder|curry powder|turmeric|bay leaf|bay leaves|seasoning|allspice|cloves?|sage|coriander|cardamom|spices?|bouillon)\b/i;
const NOT_A_SEASONING = /pepperoni|peppers\b/;
const COSTS_NOTHING = /^(water|ice|ice water|cooking spray|nonstick spray)$/i;
const COOKING_OIL = /^(oil|cooking oil|vegetable oil|canola oil|olive oil)$/i;
const SOFT_CHEESE_BY_CUP = /cheese|mozzarella|parmesan|provolone|jack/;

const TEASPOONS = { tsp: 1, tbsp: 3, cup: 48, pint: 96, quart: 192, gallon: 768 };
const OUNCES = { oz: 1, lb: 16 };
const COUNTED_BY_PIECE = ['whole', 'stalk', 'clove'];
const COUNTED = [
  ...COUNTED_BY_PIECE,
  ...['can', 'head', 'loaf', 'bunch', 'pack', 'box', 'bag', 'jar', 'packet', 'carton'],
];

const FRACTION_CHARACTERS = {
  '½': '1/2',
  '¼': '1/4',
  '¾': '3/4',
  '⅓': '1/3',
  '⅔': '2/3',
  '⅛': '1/8',
};

const toFoodName = (text) =>
  text
    .replace(/[^\p{L}\p{N} '-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);

const withoutNotes = (text) => text.replace(/\([^)]*\)/g, ' ');

/** Reads the number and unit at the start of a line, and where the food's name begins. */
function readMeasure(words) {
  let number;
  let unit;
  let i = 0;
  for (; i < words.length; i++) {
    const word = words[i].toLowerCase().replace(/\.$/, '');
    const value = readNumber(word);
    const hasNumber = number !== undefined;
    if (value !== undefined && !(hasNumber && /^an?$/.test(word))) {
      const isRange = words[i - 1]?.toLowerCase() === 'to';
      if (!hasNumber || (isRange && !/\//.test(word) && word !== 'half')) number = value;
      else if (/\//.test(word) || word === 'half') number += value;
    } else if (word === 'to' && hasNumber) {
      if (readNumber(words[i + 1]?.toLowerCase() || '') === undefined) break;
    } else if (!unit && hasNumber && readUnit(word)) {
      unit = readUnit(word);
    } else if (!(word === 'of' && hasNumber)) {
      break;
    }
  }
  return { number, unit, nameStart: i };
}

/** The catalog food a name stands for, if every other word only describes it. */
function matchFood(name) {
  const words = name.split(' ');
  for (let length = words.length; length > 0; length--) {
    for (let start = 0; start + length <= words.length; start++) {
      const end = start + length;
      const food = findFood(words.slice(start, end).join(' '));
      const restDescribes = words.every(
        (word, i) => (i >= start && i < end) || recipeDescriptors.has(word),
      );
      if (food && restDescribes) return food;
    }
  }
  if (/^elbow (noodles|pasta)$/.test(name)) return 'macaroni';
  if (COOKING_OIL.test(name)) return 'olive oil';
  if (SEASONING.test(name) && !NOT_A_SEASONING.test(name)) return 'spice';
  return undefined;
}

function toAmount(food, number, unit) {
  const { unit: ownUnit, packSize } = foods[food];
  if (unit === ownUnit) return number;
  if (TEASPOONS[unit] && TEASPOONS[ownUnit]) {
    return (number * TEASPOONS[unit]) / TEASPOONS[ownUnit];
  }
  if (OUNCES[unit] && OUNCES[ownUnit]) return (number * OUNCES[unit]) / OUNCES[ownUnit];
  if (unit === 'cup' && ownUnit === 'oz' && SOFT_CHEESE_BY_CUP.test(food)) return number * 4;
  if (unit === 'dozen') return number * 12;
  if (unit === 'pack') return number * packSize;
  if (unit) {
    return COUNTED_BY_PIECE.includes(ownUnit) ? Math.max(1, Math.round(number)) : packSize;
  }
  if (number === undefined) return packSize;
  if (COUNTED.includes(ownUnit)) return number;
  return ownUnit === 'lb' ? number * 0.5 : packSize;
}

/**
 * @param {string} line
 * @param {Record<string, { unit: string, price: number }>} newFoods Collects foods the catalog lacks
 * @returns {import('../types.js').Ingredient | null}
 */
export function parseIngredient(line, newFoods) {
  const text = line
    .trim()
    .replace(/^[-*•]\s*/, '')
    .replace(/[½¼¾⅓⅔⅛]/g, (char) => ` ${FRACTION_CHARACTERS[char]}`)
    .replace(/(\d)(lbs?|oz|g)\b/gi, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  if (!text) return null;

  const words = withoutNotes(text)
    // "2 15-oz cans" is two cans.
    .replace(/(\d)\s+\d+(\.\d+)?[- ]?(oz|ounce)s?\.?[- ]+(?=(can|jar|pack|bag|box|bottle))/i, '$1 ')
    .replace(/(\d)\s*[-–]\s*(?=\d)/g, '$1 to ')
    .trim()
    .split(/\s+/);

  const { number, unit, nameStart } = readMeasure(words);
  const measure =
    number === undefined
      ? ''
      : text
          .slice(0, Math.max(0, text.indexOf(words[nameStart] || '', 1)))
          .replace(/\s*\bof\s*$/i, '')
          .trim();
  const name =
    words
      .slice(nameStart)
      .join(' ')
      .replace(/,.*$/, '')
      .replace(/\b(to taste|for serving|as needed)\b/gi, '')
      .trim() ||
    toFoodName(withoutNotes(text)) ||
    'Something';
  const label = capitalize(name);
  const simpleName = toFoodName(name.toLowerCase());
  if (COSTS_NOTHING.test(simpleName)) {
    return { food: 'spice', amount: 0, label, measure: measure || 'as needed' };
  }

  let food = matchFood(simpleName);
  if (!food) {
    const essential = simpleName.split(' ').filter((word) => !recipeDescriptors.has(word));
    food = toFoodName(essential.join(' ') || simpleName) || 'something';
    if (!isFood(food)) {
      const isCounted = number !== undefined && !unit;
      newFoods[food] = isCounted ? { unit: 'whole', price: 1 } : { unit: 'pack', price: 3 };
      addCustomFood(food, newFoods[food]);
    }
  }

  const amount = toAmount(food, number, unit);
  const { staple } = foods[food];
  return {
    food,
    amount: staple ? amount || 0 : Math.round(amount * 1000) / 1000,
    label,
    measure: measure || (staple ? 'to taste' : ''),
  };
}
