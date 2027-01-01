/**
 * Prep day: what can be chopped, mixed or cooked ahead for the meals planned after it, limited
 * to what will still be good by then. Fridge times follow the FoodSafety.gov cold storage chart.
 */
import { cutAhead, grateAhead, rawFridgeDays } from '../data/prep-rules.js';
import { addDays, daysBetween, parseDay, today, weekAhead, weekdayName } from '../lib/dates.js';
import { mealCode } from '../state/schema.js';
import { store } from '../state/store.js';
import { amountOf, foods, quantityLabel } from './catalog.js';
import { upcomingMeals } from './schedule.js';

export const PREP_GROUPS = [
  {
    id: 'whole',
    title: 'Cook ahead',
    tip: 'Cool it quickly, then into the fridge within 2 hours. Reheat until steaming hot, 165°F.',
  },
  {
    id: 'mix',
    title: 'Sauces and marinades',
    tip: 'Label each jar with the meal it is for.',
  },
  {
    id: 'cut',
    title: 'Wash, chop and grate',
    tip: 'Do these before you touch raw meat. Keep them in closed boxes in the fridge.',
  },
  {
    id: 'freeze',
    title: 'Raw meat and fish, last',
    tip: 'Freeze what is too far off to stay safe in the fridge. If you bought it before prep day, freeze anything you will not cook within 2 days of buying it.',
  },
];

const COOKED_DAYS = 3;
const SAUCE_DAYS = 4;
const CUT_DAYS = 4;
const SOFT_VEGETABLES = ['bell peppers', 'mushrooms', 'zucchini', 'garlic'];
const GRATED_DAYS = 5;

/** The next prep day, or today when none is set. */
export const prepDate = () => {
  const { weekday } = store.kitchen.prep;
  return weekday === null
    ? today()
    : weekAhead().find((date) => parseDay(date).getDay() === weekday);
};

/** An amount in words, such as "3 onions" or "1.25 lb of chicken". */
function amountInWords(food, amount) {
  const { unit } = foods[food];
  const isCounted = ['whole', 'stalk', 'clove'].includes(unit);
  const count = isCounted ? Math.ceil(amount - 0.01) : Math.ceil(amount * 4 - 0.01) / 4;
  if (unit !== 'whole') return `${quantityLabel(food, count)} of ${food}`;
  if (count === 1) return `1 ${food.replace(/([a-z])s$/, '$1')}`;
  if (/s$|zucchini|broccoli/.test(food)) return `${count} ${food}`;
  return `${count} ${food}s`;
}

const lowerFirst = (text) => text[0].toLowerCase() + text.slice(1);

/**
 * @typedef {object} PrepTask
 * @property {string} key Saved when the task is ticked, so its format must not change
 * @property {string} group
 * @property {string} title
 * @property {(import('./schedule.js').PlannedMeal & { daysAhead: number })[]} meals
 * @property {string[]} recipeIds
 * @property {string} goodUntil
 * @property {string} storage
 * @property {{ date: string, text: string }} [reminder]
 */

/** @returns {{ tasks: PrepTask[], reminders: { date: string, text: string }[], meals: object[] }} */
export function planPrep(date = prepDate()) {
  const meals = upcomingMeals()
    .filter((meal) => meal.date > date)
    .map((meal) => ({ ...meal, daysAhead: daysBetween(date, meal.date) }));
  const tasks = [];
  const reminders = [];
  /** Meals made whole, which need no further prep. */
  const finished = new Set();

  const addTask = (group, title, forMeals, storage, reminder) => {
    tasks.push({
      key: [group, title, forMeals.map((meal) => meal.date + mealCode(meal.meal)).join()].join('|'),
      group,
      title,
      meals: forMeals,
      recipeIds: [...new Set(forMeals.map(({ recipe }) => recipe.id))],
      goodUntil: forMeals.at(-1).date,
      storage,
      ...(reminder ? { reminder } : {}),
    });
    if (reminder) reminders.push(reminder);
  };
  const byRecipe = (test) => {
    const groups = new Map();
    for (const meal of meals.filter((entry) => test(entry.recipe.prep ?? {}, entry))) {
      groups.set(meal.recipe.id, [...(groups.get(meal.recipe.id) ?? []), meal]);
    }
    return [...groups.values()];
  };
  const totalOf = (forMeals, food) =>
    forMeals.reduce((sum, { recipe }) => sum + amountOf(recipe, food), 0);

  // Whole dishes
  const cookAhead = ([{ recipe }, ...others]) => {
    const portions = (others.length + 1) * recipe.servingsEaten;
    const batches = Math.ceil(portions / recipe.servingsMade - 0.01);
    return `${recipe.name}: ${lowerFirst(recipe.prep.cookAhead)}${batches > 1 ? `, ${batches} batches` : ''}`;
  };
  for (const group of byRecipe((prep, meal) => prep.cookAhead && meal.daysAhead <= COOKED_DAYS)) {
    group.forEach((meal) => finished.add(meal));
    addTask('whole', cookAhead(group), group, 'Keeps 3 days in the fridge');
  }
  for (const group of byRecipe((prep, meal) => prep.freezes && meal.daysAhead > COOKED_DAYS)) {
    group.forEach((meal) => finished.add(meal));
    const thawOn = addDays(group[0].date, -1);
    addTask(
      'whole',
      `${cookAhead(group)}, then freeze`,
      group,
      `Move it to the fridge on ${weekdayName(thawOn)}`,
      { date: thawOn, text: `Move the ${group[0].recipe.name} from the freezer to the fridge` },
    );
  }

  // Parts that several meals share
  for (const rice of ['rice', 'brown rice']) {
    const withRice = meals.filter(
      ({ recipe, daysAhead }) =>
        recipe.prep?.rice && daysAhead <= COOKED_DAYS && amountOf(recipe, rice),
    );
    if (!withRice.length) continue;
    const amount = amountInWords(rice, totalOf(withRice, rice)).replace(' of ', ' of dry ');
    addTask('whole', `Cook ${amount}`, withRice, 'Keeps 3 days in the fridge');
  }
  const withEggs = meals.filter(({ recipe }) => recipe.prep?.boiledEggs);
  if (withEggs.length) {
    const eggs = Math.ceil(totalOf(withEggs, 'eggs'));
    addTask('whole', `Hard-boil ${eggs} eggs`, withEggs, 'Keeps a week in the shell');
  }

  // Mixes, sauces and marinades
  for (const group of byRecipe((prep) => prep.dryMix)) {
    addTask('mix', group[0].recipe.prep.dryMix, group, 'Keeps for weeks in the cupboard');
  }
  for (const group of byRecipe(
    (prep, meal) => prep.sauce && meal.daysAhead <= SAUCE_DAYS && !finished.has(meal),
  )) {
    const { name, prep } = group[0].recipe;
    addTask('mix', `Mix ${prep.sauce} for ${name}`, group, 'Keeps 4 days in the fridge');
  }
  for (const meal of meals) {
    const { name, prep = {} } = meal.recipe;
    const dayBefore = addDays(meal.date, -1);
    if (prep.marinate && meal.daysAhead === 1) {
      const title = `Marinate the ${prep.marinate} for ${name}`;
      addTask('mix', title, [meal], 'In the fridge until you cook it');
    } else if (prep.marinate && meal.daysAhead <= SAUCE_DAYS) {
      addTask(
        'mix',
        `Mix the marinade for ${name}, without the ${prep.marinate}`,
        [meal],
        `Add the ${prep.marinate} on ${weekdayName(dayBefore)} evening`,
        { date: dayBefore, text: `Put the ${prep.marinate} for ${name} in its marinade` },
      );
    }
    if (prep.nightBefore && !finished.has(meal)) {
      const title = `${prep.nightBefore.replace(/ the night before( cooking)?/, '')} for ${name}`;
      if (meal.daysAhead === 1) addTask('mix', title, [meal], 'Ready in the morning');
      else reminders.push({ date: dayBefore, text: title });
    }
  }

  // Vegetables and cheese
  for (const [food, verb] of Object.entries(cutAhead)) {
    const keeps = SOFT_VEGETABLES.includes(food) ? CUT_DAYS - 1 : CUT_DAYS;
    const using = meals.filter(
      (meal) => meal.daysAhead <= keeps && !finished.has(meal) && amountOf(meal.recipe, food),
    );
    const amount = totalOf(using, food);
    if (!using.length || (food === 'garlic' && amount < 4)) continue;
    addTask(
      'cut',
      `${verb} ${amountInWords(food, amount)}`,
      using,
      `Keeps about ${keeps} days, cut the way each recipe says`,
    );
  }
  for (const food of grateAhead) {
    const isGrated = (item) =>
      item.food === food && item.amount && !/slice/i.test(item.label + item.measure);
    const using = meals.filter(
      (meal) =>
        meal.daysAhead <= GRATED_DAYS &&
        !finished.has(meal) &&
        meal.recipe.id !== 'r_caprese_salad' &&
        meal.recipe.ingredients.some(isGrated),
    );
    const amount = totalOf(using, food);
    if (amount < 2) continue;
    const title = `Grate ${amountInWords(food, amount)}`;
    addTask('cut', title, using, 'Skip it if yours is already grated');
  }

  // Raw meat that would not keep
  for (const meal of meals.filter((entry) => !finished.has(entry))) {
    for (const [food, days] of Object.entries(rawFridgeDays)) {
      const amount = amountOf(meal.recipe, food);
      if (!amount || meal.daysAhead <= days) continue;
      const isLarge = food === 'whole chicken' || (foods[food].unit === 'lb' && amount >= 3);
      const thawOn = addDays(meal.date, meal.recipe.prep?.marinate || isLarge ? -2 : -1);
      addTask(
        'freeze',
        `Freeze ${amountInWords(food, amount)}`,
        [meal],
        `Move it to the fridge on ${weekdayName(thawOn)}`,
        {
          date: thawOn,
          text: `Move the ${food} for ${meal.recipe.name} from the freezer to the fridge`,
        },
      );
    }
  }

  reminders.sort((a, b) => a.date.localeCompare(b.date));
  return { tasks, reminders, meals };
}

export const isDone = (task) => Boolean(store.kitchen.prep.done[task.key]);

export function prepProgress() {
  const { tasks } = planPrep();
  return { total: tasks.length, done: tasks.filter(isDone).length };
}

export function setDone(task, done) {
  const { prep } = store.kitchen;
  if (!done) {
    delete prep.done[task.key];
    return;
  }
  const { key, title, recipeIds, goodUntil, reminder } = task;
  prep.done[key] = {
    key,
    title,
    recipeIds,
    goodUntil,
    preparedOn: prepDate(),
    ...(reminder ? { reminder } : {}),
  };
}

/** Finished prep that is still good today. */
export const readyPrep = () =>
  Object.values(store.kitchen.prep.done).filter(
    ({ preparedOn, goodUntil }) => preparedOn <= today() && goodUntil >= today(),
  );
