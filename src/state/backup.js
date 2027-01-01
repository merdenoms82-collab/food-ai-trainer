/** Backups hold the whole kitchen as text. A file can hold anything, so every value is checked. */
import { AVOIDABLE, DIETS } from '../domain/allergens.js';
import { BATCH_SIZES } from '../domain/scaling.js';
import { MAX_HOUSEHOLD } from '../config.js';
import { isIsoDay, today } from '../lib/dates.js';
import { fromStored, toStored } from './schema.js';

const RECIPE_ID = /^[\w:]{1,60}$/;
const UNSAFE_KEY = /[<>"&]/;
const RESERVED_KEYS = ['__proto__', 'constructor'];

const number = (value, fallback = 0) => (Number.isFinite(Number(value)) ? Number(value) : fallback);
const clamp = (value, min, max = Infinity) => Math.min(max, Math.max(min, value));
const object = (value) =>
  value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const objects = (value) =>
  Array.isArray(value) ? value.filter((item) => item && typeof item === 'object') : [];
const text = (value, length) => String(value ?? '').slice(0, length);
const oneOf = (value, options, fallback) => (options.includes(value) ? value : fallback);
const isRecipeId = (value) => typeof value === 'string' && RECIPE_ID.test(value);

const byDate = (value, isValid) =>
  Object.fromEntries(
    Object.entries(object(value)).filter(([date, item]) => isIsoDay(date) && isValid(item)),
  );
const byName = (value, clean) =>
  Object.fromEntries(
    Object.entries(object(value))
      .filter(([name]) => !UNSAFE_KEY.test(name) && !RESERVED_KEYS.includes(name))
      .map(([name, item]) => [name, clean(item)]),
  );

const cleanCooked = ({ id, d, g, u, left, m }) => ({
  id,
  d,
  ...(g === null || g === undefined ? {} : { g: number(g) }),
  ...(Array.isArray(u)
    ? {
        u: u
          .filter(Array.isArray)
          .map(([food, quantity, useBy]) => [
            text(food, 60),
            number(quantity),
            isIsoDay(useBy) ? useBy : null,
          ]),
      }
    : {}),
  ...(left ? { left: 1 } : {}),
  ...(['b', 'l', 'x'].includes(m) ? { m } : {}),
});

const cleanFamilyRecipe = (recipe) => ({
  id: recipe.id,
  n: text(recipe.n, 60) || 'Recipe',
  c: oneOf(recipe.c, ['mine', 'breakfast', 'lunch', 'side'], 'mine'),
  sv: clamp(number(recipe.sv, 4), 1, 40),
  t: clamp(number(recipe.t, 45), 1, 1440),
  i: recipe.i
    .filter(Array.isArray)
    .map(([food, amount, label, measure]) => [
      text(food, 60),
      number(amount),
      text(label, 80),
      text(measure, 80),
    ]),
  s: recipe.s.map((step) => text(step, 2000)),
  ...(recipe.raw ? { raw: text(recipe.raw, 4000) } : {}),
  ...(recipe.gone ? { gone: 1 } : {}),
});

const cleanPrep = ({ wd, done }) => ({
  wd: Number.isInteger(wd) && wd >= 0 && wd < 7 ? wd : null,
  done: Object.fromEntries(
    Object.entries(object(done))
      .filter(
        ([, task]) => isIsoDay(object(task).till) && isIsoDay(task.on) && Array.isArray(task.ids),
      )
      .map(([key, { t, ids, till, on, n }]) => [
        key,
        {
          k: key,
          t: text(t, 300),
          ids: ids.filter(isRecipeId),
          till,
          on,
          ...(isIsoDay(object(n).d)
            ? { n: { d: n.d, t: text(n.t, 300), ...(n.ok ? { ok: 1 } : {}) } }
            : {}),
        },
      ]),
  ),
});

const cleanHousehold = ({ n, diet, avoid, also }) => ({
  n: clamp(Math.round(number(n, 2)), 1, MAX_HOUSEHOLD),
  diet: oneOf(
    diet,
    DIETS.map(({ id }) => id),
    'any',
  ),
  avoid: AVOIDABLE.map(({ id }) => id).filter((id) => Array.isArray(avoid) && avoid.includes(id)),
  also: text(also, 120),
});

/** @returns {Partial<import('../types.js').Kitchen> | null} Null when the text is not a backup */
export function parseBackup(contents) {
  let parsed;
  try {
    parsed = JSON.parse(contents);
  } catch {
    return null;
  }
  const stored = parsed?.kitchen || parsed;
  if (!stored || !Array.isArray(stored.pantry)) return null;
  if (!stored.plan || typeof stored.plan !== 'object') return null;

  const { more, goal, last, home } = stored;
  return fromStored({
    pantry: objects(stored.pantry).map(({ k, q, x }) => ({
      k: text(k, 60),
      q: clamp(number(q), 0),
      x: isIsoDay(x) ? x : null,
    })),
    other: objects(stored.other).map(({ n }) => ({ n: text(n, 60) })),
    plan: byDate(stored.plan, isRecipeId),
    pin: byDate(stored.pin, isRecipeId),
    more: { b: byDate(object(more).b, isRecipeId), l: byDate(object(more).l, isRecipeId) },
    sides: byDate(stored.sides, (ids) => Array.isArray(ids) && ids.every(isRecipeId)),
    budget: clamp(number(stored.budget, 60), 5, 1000),
    goal: {
      n: text(object(goal).n || 'A weekend away', 40),
      a: clamp(number(object(goal).a, 400), 1),
    },
    mode: oneOf(stored.mode, ['best', 'use', 'none', 'save'], 'best'),
    got: byName(stored.got, Boolean),
    extra: objects(stored.extra).map(({ n, k, g }) => ({
      n: text(n, 60),
      ...(k ? { k: text(k, 80) } : {}),
      ...(g ? { g: true } : {}),
    })),
    fav: byName(stored.fav, () => 1),
    notes: byName(stored.notes, (note) => text(note, 2000)),
    freq: byName(stored.freq, (count) => number(count)),
    batch: byName(stored.batch, (size) => oneOf(Number(size), BATCH_SIZES, 1)),
    foods: byName(stored.foods, (food) => ({
      u: oneOf(object(food).u, ['whole', 'pack'], 'pack'),
      p: number(object(food).p, 3),
    })),
    mine: objects(stored.mine)
      .filter(({ id, i, s }) => /^my_\w{1,40}$/.test(id) && Array.isArray(i) && Array.isArray(s))
      .map(cleanFamilyRecipe),
    cooked: objects(stored.cooked)
      .filter(({ id, d }) => isRecipeId(id) && isIsoDay(d))
      .map(cleanCooked),
    last:
      isIsoDay(object(last).d) && isRecipeId(last.id)
        ? { d: last.d, id: last.id, ...(last.off ? { off: 1 } : {}) }
        : null,
    missed: objects(stored.missed).filter(({ d, id }) => isIsoDay(d) && isRecipeId(id)),
    have: byName(stored.have, () => 1),
    ...(stored.out
      ? {
          out: {
            n: clamp(Math.round(number(object(stored.out).n, 1)), 0, 7),
            p: clamp(number(object(stored.out).p, 10), 1, 100),
          },
        }
      : {}),
    prep: cleanPrep(object(stored.prep)),
    ...(home ? { home: cleanHousehold(object(home)) } : {}),
    hi: 1,
  });
}

export const createBackup = (kitchen) =>
  JSON.stringify({ app: 'DarsNest', saved: today(), kitchen: toStored(kitchen) });

export const createBackupFile = (kitchen) =>
  new File([createBackup(kitchen)], `darsnest-kitchen-${today()}.json`, {
    type: 'application/json',
  });
