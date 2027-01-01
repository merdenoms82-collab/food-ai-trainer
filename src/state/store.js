/** The kitchen in memory, and everything that loads, saves and undoes it. */
import { DEFAULT_HOUSEHOLD, DEFAULT_TAKEOUT, STORAGE_KEY } from '../config.js';
import {
  canServe,
  foods,
  isFood,
  isMainDish,
  recipeById,
  recipes,
  syncFamilyRecipes,
  useVersions,
} from '../domain/catalog.js';
import { savingsOf } from '../domain/savings.js';
import { scaleRecipes } from '../domain/scaling.js';
import { daysFromToday, today } from '../lib/dates.js';
import { fromStored, toStored } from './schema.js';

export const store = {
  /** @type {import('../types.js').Kitchen} */
  kitchen: null,
  /** Recipes that suit the household. @type {import('../types.js').Recipe[]} */
  available: [],
  /** The ones that can be planned as a dinner. @type {import('../types.js').Recipe[]} */
  dinners: [],
  /** True when the browser refuses to save, as in some private windows. */
  isUnsaved: false,
};

export const household = () => store.kitchen.household ?? DEFAULT_HOUSEHOLD;

const SAMPLE_PANTRY = [
  ['salmon', 1.5, 1],
  ['broccoli', 2, 2],
  ['lemon', 2, 16],
  ['chicken', 1.5, 2],
  ['bell peppers', 2, 3],
  ['heavy cream', 1, 3],
  ['flour tortillas', 1, 6],
  ['milk', 5, 5],
  ['cheddar cheese', 6, 12],
  ['eggs', 8, 15],
  ['parmesan', 5, 30],
  ['sour cream', 8, 9],
  ['onion', 3, 20],
  ['garlic', 6, 20],
  ['lime', 1, 12],
  ['rice', 7],
  ['pasta', 1],
  ['black beans', 2],
  ['diced tomatoes', 1],
  ['salsa', 1],
  ['chicken broth', 4],
];

const SAMPLE_COOKED = [
  ['r_shepherds_pie', -13],
  ['r_enchiladas', -11],
  ['r_chili', -9],
  ['r_fried_rice', -8],
  ['r_sheet_pan_sausage_veg', -6],
  ['r_chicken_caesar_salad', -4],
  ['r_mac_cheese_sausage', -2],
  ['r_beef_stew', -1],
];

/** @returns {import('../types.js').Kitchen} */
export const emptyKitchen = () => ({
  household: null,
  pantry: [],
  otherItems: [],
  meals: { breakfast: {}, lunch: {}, dinner: {} },
  picked: {},
  sides: {},
  cooked: [],
  lastDinner: null,
  missedDinners: [],
  staples: {},
  takeout: { ...DEFAULT_TAKEOUT },
  budget: 60,
  goal: { name: 'A weekend away', amount: 400 },
  pickMode: 'best',
  passedOver: [],
  checkedOff: {},
  extras: [],
  favorites: {},
  notes: {},
  timesAdded: {},
  batches: {},
  familyRecipes: [],
  customFoods: {},
  prep: { weekday: null, done: {} },
});

/** A stocked kitchen for looking around. */
export const sampleKitchen = () => ({
  ...emptyKitchen(),
  household: { ...DEFAULT_HOUSEHOLD },
  pantry: SAMPLE_PANTRY.map(([food, quantity, days]) => ({
    food,
    quantity,
    useBy: days === undefined ? null : daysFromToday(days),
  })),
  goal: { name: 'Weekend at the coast', amount: 400 },
  cooked: SAMPLE_COOKED.map(([recipeId, days]) => ({
    recipeId,
    date: daysFromToday(days),
    meal: 'dinner',
  })),
});

/** Sizes the recipes and filters out what the household avoids. Run after either changes. */
export function applyHousehold() {
  syncFamilyRecipes(store.kitchen);
  useVersions(household());
  scaleRecipes(household().size, store.kitchen.batches);
  store.available = recipes.filter((recipe) => !recipe.deleted && canServe(recipe, household()));
  store.dinners = store.available.filter(isMainDish);
}

/** How far back dinners are asked about. */
const ASK_ABOUT_DAYS = 6;

/** Keeps planned dinners from days the app was not opened, to ask whether they were cooked. */
function rememberMissedDinners(yesterday) {
  const { kitchen } = store;
  const { dinner } = kitchen.meals;
  const { lastDinner } = kitchen;
  const candidates = [
    ...kitchen.missedDinners,
    ...(lastDinner && !lastDinner.dismissed ? [lastDinner] : []),
    // A dinner that was asked about the day after has its answer already.
    ...(kitchen.household
      ? Object.entries(dinner)
          .filter(([date]) => date !== lastDinner?.date)
          .map(([date, recipeId]) => ({ date, recipeId }))
      : []),
  ];
  const oldest = daysFromToday(-ASK_ABOUT_DAYS);
  const byDate = new Map();
  for (const { date, recipeId } of candidates) {
    const isCooked = kitchen.cooked.some((entry) => entry.date === date && entry.meal === 'dinner');
    if (date >= oldest && date < yesterday && recipeById(recipeId) && !isCooked) {
      byDate.set(date, { date, recipeId });
    }
  }
  kitchen.missedDinners = [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
  for (const date of Object.keys(dinner)) if (date < yesterday) delete dinner[date];
}

/** Puts a kitchen in use, dropping whatever has passed or no longer exists. */
export function useKitchen(kitchen) {
  store.kitchen = kitchen;
  syncFamilyRecipes(kitchen);

  const yesterday = daysFromToday(-1);
  rememberMissedDinners(yesterday);
  const lastPlanned = kitchen.meals.dinner[yesterday];
  if (recipeById(lastPlanned) && kitchen.lastDinner?.date !== yesterday) {
    kitchen.lastDinner = {
      date: yesterday,
      recipeId: lastPlanned,
      ...(kitchen.household ? {} : { dismissed: true }),
    };
  }

  for (const [date, ids] of Object.entries(kitchen.sides)) {
    if (date < yesterday || !ids.length) delete kitchen.sides[date];
    else kitchen.sides[date] = ids.filter(recipeById);
  }
  for (const meal of ['breakfast', 'lunch']) {
    const planned = kitchen.meals[meal];
    for (const [date, id] of Object.entries(planned)) {
      if (date < today() || !recipeById(id)) delete planned[date];
    }
  }
  const { done } = kitchen.prep;
  for (const [key, task] of Object.entries(done)) {
    if (!(task.goodUntil >= today())) delete done[key];
  }
  kitchen.cooked = kitchen.cooked.filter((entry) => recipeById(entry.recipeId));
  kitchen.pantry = kitchen.pantry.filter((item) => isFood(item.food));

  applyHousehold();
  for (const entry of kitchen.cooked) entry.saved ??= savingsOf(recipeById(entry.recipeId));
}

/* Saving and loading */

let lastSaved = null;

/** @returns {boolean} False the first time a save fails, so the person can be told once */
export function save() {
  const stored = JSON.stringify(toStored(store.kitchen));
  if (stored === lastSaved) return true;
  try {
    localStorage.setItem(STORAGE_KEY, stored);
    lastSaved = stored;
    store.isUnsaved = false;
    return true;
  } catch {
    const isFirstFailure = !store.isUnsaved;
    store.isUnsaved = true;
    return !isFirstFailure;
  }
}

/** @returns {import('../types.js').Kitchen | null} */
export function load() {
  let contents = null;
  try {
    contents = localStorage.getItem(STORAGE_KEY);
    if (!contents) return null;
    const stored = JSON.parse(contents);
    if (!stored?.pantry || !stored.plan) throw new Error('Not a kitchen');
    return { ...emptyKitchen(), ...fromStored(stored) };
  } catch {
    setAside(contents);
    return null;
  }
}

/** A kitchen that cannot be read is kept under another name, never written over. */
function setAside(contents) {
  try {
    if (contents) localStorage.setItem(`${STORAGE_KEY}-unreadable`, contents);
  } catch {
    // Storage is full or blocked. There is nowhere left to keep it.
  }
}

/** True when another tab has saved a newer kitchen. */
export const isNewerVersion = (event) =>
  event.key === STORAGE_KEY && Boolean(event.newValue) && event.newValue !== lastSaved;

export const forgetLastSave = () => {
  lastSaved = null;
};

/** Small values kept beside the kitchen, such as running timers. Losing one is harmless. */
export const sideStorage = {
  get(name) {
    try {
      return JSON.parse(localStorage.getItem(`${STORAGE_KEY}-${name}`));
    } catch {
      return null;
    }
  },
  set(name, value) {
    try {
      if (value) localStorage.setItem(`${STORAGE_KEY}-${name}`, JSON.stringify(value));
      else localStorage.removeItem(`${STORAGE_KEY}-${name}`);
    } catch {
      // Blocked storage only means the value does not survive a reload.
    }
  },
};

export function deleteEverything() {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(STORAGE_KEY))
      .forEach((key) => localStorage.removeItem(key));
  } catch {
    // Nothing was saved in the first place.
  }
}

/* Undo */

let undoPoint = null;

export const snapshot = () => JSON.stringify(store.kitchen);
/** Call before a change that the person can take back. */
export const markUndo = (point = snapshot()) => {
  undoPoint = point;
};
export function undo() {
  store.kitchen = JSON.parse(undoPoint);
  applyHousehold();
}

/** Adds food to the pantry, together with what is there if the date is the same. */
export function addToPantry(food, quantity, useBy = defaultUseBy(food)) {
  const { pantry, timesAdded } = store.kitchen;
  timesAdded[food] = (timesAdded[food] || 0) + 1;
  returnToPantry(pantry, { food, quantity, useBy });
}

export function returnToPantry(pantry, { food, quantity, useBy }) {
  const same = pantry.find((item) => item.food === food && item.useBy === useBy);
  if (same) same.quantity = Math.round((same.quantity + quantity) * 100) / 100;
  else pantry.push({ food, quantity, useBy });
}

const defaultUseBy = (food) => {
  const { shelfLife } = foods[food];
  return shelfLife ? daysFromToday(shelfLife) : null;
};
