/** Reads what people type or dictate: "eggs, 2 lb chicken and a gallon of milk". */
import {
  aliases,
  compoundNames,
  descriptors,
  joinedNames,
  knownOutsideCatalog,
  numberWords,
  unitWords,
} from '../data/food-vocabulary.js';
import { capitalize } from '../lib/text.js';
import { foods, isFood } from './catalog.js';

const CUPS_PER = { gallon: 16, quart: 4, pint: 2 };
const LONGEST_FOOD_NAME = 4;

/** @returns {string | undefined} */
export const readUnit = (word) =>
  [word, word.replace(/s$/, '')]
    .filter((spelling) => Object.hasOwn(unitWords, spelling))
    .map((spelling) => unitWords[spelling])[0];

/** @returns {number | undefined} */
export function readNumber(word) {
  if (/^\d*\.?\d+$/.test(word)) return Number(word);
  if (/^\d+\/[1-9]\d*$/.test(word)) {
    const [top, bottom] = word.split('/');
    return top / bottom;
  }
  return Object.hasOwn(numberWords, word) ? numberWords[word] : undefined;
}

const isArticle = (word) => /^an?$/.test(word);

/** The catalog name for a word or phrase, singular or plural. */
export function findFood(phrase) {
  const spellings = [
    phrase,
    `${phrase}s`,
    `${phrase}es`,
    phrase.replace(/s$/, ''),
    phrase.replace(/es$/, ''),
    phrase.replace(/y$/, 'ies'),
  ];
  for (const spelling of spellings) {
    if (isFood(spelling)) return spelling;
    if (Object.hasOwn(aliases, spelling)) return aliases[spelling];
  }
  return undefined;
}

/** Turns "2 lb" or "a dozen" into the food's own unit. Without an amount, one pack is meant. */
function toQuantity(food, number, unit) {
  const { unit: ownUnit, packSize } = foods[food];
  const count = number ?? (unit && unit !== 'pack' ? 1 : undefined);
  if (count === undefined) return packSize;
  if (unit === ownUnit) return count;
  if (unit === 'dozen') return count * 12;
  if (unit === 'oz' && ownUnit === 'lb') return count / 16;
  if (unit === 'lb' && ownUnit === 'oz') return count * 16;
  if (ownUnit === 'cup' && CUPS_PER[unit]) return count * CUPS_PER[unit];
  return !unit && ['whole', 'stalk'].includes(ownUnit) ? count : count * packSize;
}

const withoutDoubles = (word) => word.replace(/(.)\1/g, '$1');

/** True when two words differ by one wrong, missing, extra or swapped letter. */
function isOneTypoApart(a, b) {
  if (a === b) return true;
  if (a[0] !== b[0] || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const restA = a.slice(i);
  const restB = b.slice(i);
  return (
    restA.slice(1) === restB.slice(1) ||
    restA.slice(1) === restB ||
    restA === restB.slice(1) ||
    (restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2))
  );
}

let vocabulary;
const knownWords = () =>
  (vocabulary ??= new Set(
    [...Object.keys(foods).filter((name) => !foods[name].custom), ...Object.keys(aliases)]
      .flatMap((name) => name.split(' '))
      .concat(descriptors)
      .filter((word) => word.length > 3),
  ));

function correctWord(word) {
  const words = knownWords();
  const isUnderstood =
    word.length < 5 ||
    [word, `${word}s`, word.replace(/s$/, '')].some((spelling) => words.has(spelling)) ||
    knownOutsideCatalog.has(word) ||
    readNumber(word) !== undefined ||
    readUnit(word);
  if (isUnderstood) return word;

  const matches = [...words].filter(
    (known) => known.length > 4 && isOneTypoApart(withoutDoubles(word), withoutDoubles(known)),
  );
  const distinct = new Set(matches.map((match) => match.replace(/(e?s)$/, '')));
  return distinct.size === 1 ? matches[0] : word;
}

const correctSpelling = (text) =>
  text
    .replace(/([b-df-hj-np-tv-z])ys\b/g, '$1ies')
    .split(' ')
    .map(correctWord)
    .join(' ');

/**
 * Reads one entry of a list. Returns null if any word is not understood, so that an unknown
 * food is kept as typed rather than half recognized.
 *
 * @returns {{ food: string, quantity: number, useBy?: null }[] | null} `useBy: null` marks food
 *   that keeps, such as frozen and canned
 */
function readEntry(entry, { keeps = false } = {}) {
  const words = entry.split(' ');
  const phrase = words
    .filter((word) => readNumber(word) === undefined && !readUnit(word) && word !== 'of')
    .join(' ');
  if (!findFood(phrase) && compoundNames.test(phrase)) return null;

  const found = [];
  let number;
  let unit;
  for (let i = 0; i < words.length;) {
    let length = Math.min(LONGEST_FOOD_NAME, words.length - i);
    let food;
    for (; length > 0; length--) {
      food = findFood(words.slice(i, i + length).join(' '));
      if (food) break;
    }
    if (food) {
      const isCanned = /^canned (?!biscuits)/.test(words.slice(i, i + length).join(' '));
      found.push({
        food,
        quantity: toQuantity(food, number, unit),
        ...(keeps || isCanned ? { useBy: null } : {}),
      });
      number = unit = undefined;
      i += length;
      continue;
    }

    const word = words[i];
    const value = readNumber(word);
    if (value !== undefined && !(number !== undefined && isArticle(word))) {
      number = number !== undefined && word === 'half' ? number + 0.5 : value;
    } else if (readUnit(word)) {
      unit = readUnit(word);
    } else if (!descriptors.includes(word)) {
      return null;
    }
    i++;
  }
  return found.length ? found : null;
}

/** As typed first, then without "frozen", then with the spelling corrected. */
function understand(entry, correct) {
  const thawed = entry.replace(/\bfrozen (?!yogurt|custard|dinner|meal)/, '');
  const asTyped = readEntry(entry) || (thawed !== entry && readEntry(thawed, { keeps: true }));
  if (asTyped || !correct) return asTyped;

  const corrected = correctSpelling(entry);
  if (corrected === entry) return null;
  return (
    readEntry(corrected) ||
    readEntry(corrected.replace(/\bfrozen /, ''), { keeps: /\bfrozen /.test(corrected) })
  );
}

/**
 * @param {string} text
 * @param {{ correct?: boolean }} [options]
 * @returns {({ food: string, quantity: number, useBy?: null } | { unknown: string })[]}
 */
export function parseFoods(text, { correct = true } = {}) {
  const normalized = joinedNames
    .reduce((result, [pattern, name]) => result.replace(pattern, name), text.toLowerCase())
    .replace(/(\d)(lbs?|oz)\b/g, '$1 $2');

  return normalized.split(/[,;\n]|\.(?=\s|$)|\band\b|\bplus\b/).flatMap((entry) => {
    const words = entry.trim().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const found = understand(words.join(' '), correct);
    if (found) return found;

    const name = words
      .filter(
        (word, i) => readNumber(word) === undefined && !(readUnit(word) && i < 2) && word !== 'of',
      )
      .join(' ');
    return name ? [{ unknown: capitalize(name).slice(0, 40) }] : [];
  });
}

/** Every food named in a sentence, longest names first, so "cream cheese" is not read as "cream". */
export function findFoodsIn(sentence) {
  const words = sentence.split(/[^\p{L}\p{N}-]+/u).filter(Boolean);
  const found = new Set();
  for (let i = 0; i < words.length; i++) {
    for (let length = Math.min(LONGEST_FOOD_NAME, words.length - i); length > 0; length--) {
      const phrase = words.slice(i, i + length).join(' ');
      const food = phrase.length > 2 && findFood(phrase);
      if (!food) continue;
      found.add(food);
      i += length - 1;
      break;
    }
  }
  return [...found];
}
