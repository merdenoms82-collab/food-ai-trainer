/**
 * The stored form of a kitchen. Keys are short because the whole kitchen is written on every
 * change and has to fit in the browser's storage.
 *
 * Kitchens saved by every earlier version use this format, and so do backup files. New fields
 * can be added, but existing ones must keep their meaning.
 */
import { DEFAULT_TAKEOUT } from '../config.js';

const MEAL_CODES = { breakfast: 'b', lunch: 'l', dinner: 'd', extra: 'x' };
const MEALS = { b: 'breakfast', l: 'lunch', x: 'extra' };

export const mealCode = (meal) => MEAL_CODES[meal];

/** Foods that went by another name in earlier versions. */
const RENAMED = { 'egg yolks': 'eggs' };
const currentName = (food) => RENAMED[food] ?? food;

const flag = (key, value) => (value ? { [key]: 1 } : {});
const mapValues = (record, convert) =>
  Object.fromEntries(Object.entries(record ?? {}).map(([key, value]) => [key, convert(value)]));
const toFlags = (record) => mapValues(record, () => 1);
const fromFlags = (record) => mapValues(record, Boolean);

const storeUsed = (items) => items.map(({ food, quantity, useBy }) => [food, quantity, useBy]);
const loadUsed = (items) =>
  items.map(([food, quantity, useBy]) => ({ food: currentName(food), quantity, useBy }));

/** @param {import('../types.js').Kitchen} kitchen */
export function toStored(kitchen) {
  const { household, goal, lastDinner, meals, prep, takeout, staples, missedDinners } = kitchen;
  return {
    pantry: kitchen.pantry.map(({ food, quantity, useBy }) => ({ k: food, q: quantity, x: useBy })),
    other: kitchen.otherItems.map((name) => ({ n: name })),
    plan: meals.dinner,
    more: { b: meals.breakfast, l: meals.lunch },
    pin: kitchen.picked,
    sides: kitchen.sides,
    budget: kitchen.budget,
    goal: { n: goal.name, a: goal.amount },
    mode: kitchen.pickMode,
    seen: kitchen.passedOver,
    got: kitchen.checkedOff,
    extra: kitchen.extras.map(({ name, staple, checked }) => ({
      n: name,
      ...(staple ? { k: staple } : {}),
      ...(checked ? { g: true } : {}),
    })),
    cooked: kitchen.cooked.map((entry) => ({
      id: entry.recipeId,
      d: entry.date,
      ...(entry.saved === undefined ? {} : { g: entry.saved }),
      ...(entry.used ? { u: storeUsed(entry.used) } : {}),
      ...flag('left', entry.leftovers),
      ...(entry.meal === 'dinner' ? {} : { m: MEAL_CODES[entry.meal] }),
    })),
    last: lastDinner && {
      d: lastDinner.date,
      id: lastDinner.recipeId,
      ...flag('off', lastDinner.dismissed),
    },
    ...(missedDinners.length
      ? { missed: missedDinners.map(({ date, recipeId }) => ({ d: date, id: recipeId })) }
      : {}),
    ...(Object.keys(staples).length ? { have: toFlags(staples) } : {}),
    ...(takeout.nights === DEFAULT_TAKEOUT.nights && takeout.price === DEFAULT_TAKEOUT.price
      ? {}
      : { out: { n: takeout.nights, p: takeout.price } }),
    fav: toFlags(kitchen.favorites),
    notes: kitchen.notes,
    freq: kitchen.timesAdded,
    batch: kitchen.batches,
    foods: mapValues(kitchen.customFoods, ({ unit, price }) => ({ u: unit, p: price })),
    mine: kitchen.familyRecipes.map((recipe) => ({
      id: recipe.id,
      n: recipe.name,
      c: recipe.category,
      sv: recipe.servings,
      t: recipe.minutes,
      i: recipe.ingredients.map(({ food, amount, label, measure }) => [
        food,
        amount,
        label,
        measure,
      ]),
      s: recipe.steps,
      ...(recipe.written ? { raw: recipe.written } : {}),
      ...flag('gone', recipe.deleted),
    })),
    prep: {
      wd: prep.weekday,
      done: mapValues(prep.done, (task) => ({
        k: task.key,
        t: task.title,
        ids: task.recipeIds,
        till: task.goodUntil,
        on: task.preparedOn,
        ...(task.reminder
          ? {
              n: {
                d: task.reminder.date,
                t: task.reminder.text,
                ...flag('ok', task.reminder.done),
              },
            }
          : {}),
      })),
    },
    ...(household
      ? {
          home: {
            n: household.size,
            diet: household.diet,
            avoid: household.avoid,
            also: household.alsoAvoid,
          },
        }
      : {}),
    ...flag('hi', kitchen.welcomed),
  };
}

/**
 * Reads a stored kitchen. Early versions saved fewer fields, so everything but the pantry and
 * the plan is optional.
 *
 * @returns {Partial<import('../types.js').Kitchen>}
 */
export function fromStored(stored) {
  const { home, goal, last, more, prep } = stored;
  return {
    household: home
      ? { size: home.n, diet: home.diet, avoid: home.avoid, alsoAvoid: home.also ?? '' }
      : null,
    pantry: stored.pantry.map(({ k, q, x }) => ({
      food: currentName(k),
      quantity: q,
      useBy: x ?? null,
    })),
    otherItems: (stored.other ?? []).map(({ n }) => n),
    meals: {
      breakfast: { ...more?.b },
      lunch: { ...more?.l },
      dinner: { ...stored.plan },
    },
    picked: stored.pin ?? {},
    sides: { ...stored.sides },
    ...(stored.budget === undefined ? {} : { budget: stored.budget }),
    ...(goal ? { goal: { name: goal.n, amount: goal.a } } : {}),
    pickMode: stored.mode ?? 'best',
    passedOver: stored.seen ?? [],
    checkedOff: stored.got ?? {},
    extras: (stored.extra ?? []).map(({ n, k, g }) => ({
      name: n,
      ...(k ? { staple: k } : {}),
      ...(g ? { checked: true } : {}),
    })),
    ...(stored.cooked
      ? {
          cooked: stored.cooked.map(({ id, d, g, u, left, m }) => ({
            recipeId: id,
            date: d,
            meal: MEALS[m] ?? 'dinner',
            ...(g === undefined || g === null ? {} : { saved: g }),
            ...(u ? { used: loadUsed(u) } : {}),
            ...(left ? { leftovers: true } : {}),
          })),
        }
      : {}),
    lastDinner: last
      ? { date: last.d, recipeId: last.id, ...(last.off ? { dismissed: true } : {}) }
      : null,
    missedDinners: (stored.missed ?? []).map(({ d, id }) => ({ date: d, recipeId: id })),
    staples: fromFlags(stored.have),
    takeout: stored.out ? { nights: stored.out.n, price: stored.out.p } : { ...DEFAULT_TAKEOUT },
    favorites: fromFlags(stored.fav),
    notes: stored.notes ?? {},
    timesAdded: stored.freq ?? {},
    batches: stored.batch ?? {},
    customFoods: mapValues(stored.foods, ({ u, p }) => ({ unit: u, price: p })),
    familyRecipes: (stored.mine ?? []).map((recipe) => ({
      id: recipe.id,
      name: recipe.n,
      category: recipe.c,
      servings: recipe.sv,
      minutes: recipe.t,
      ingredients: recipe.i.map(([food, amount, label, measure]) => ({
        food: currentName(food),
        amount,
        label,
        measure,
      })),
      steps: recipe.s,
      ...(recipe.raw ? { written: recipe.raw } : {}),
      ...(recipe.gone ? { deleted: true } : {}),
    })),
    prep: {
      weekday: prep?.wd ?? null,
      done: mapValues(prep?.done, ({ k, t, ids, till, on, n }) => ({
        key: k,
        title: t,
        recipeIds: ids,
        goodUntil: till,
        preparedOn: on,
        ...(n ? { reminder: { date: n.d, text: n.t, ...(n.ok ? { done: true } : {}) } } : {}),
      })),
    },
    welcomed: Boolean(stored.hi),
  };
}
