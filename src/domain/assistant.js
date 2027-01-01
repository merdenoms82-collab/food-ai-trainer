/**
 * Chef Maya. Every answer is written ahead of time and chosen by the words in the question,
 * the pantry and what the household avoids.
 */
import { safetyAnswers } from '../data/safety-answers.js';
import { substitutions } from '../data/substitutions.js';
import { daysFromToday } from '../lib/dates.js';
import { aboutDollars, dollars, listWords } from '../lib/text.js';
import { household, store } from '../state/store.js';
import { alsoAvoidPatterns, excludedBy } from './allergens.js';
import { isSideDish, recipeById, usesFood } from './catalog.js';
import { findFoodsIn } from './food-parser.js';
import { isQuick, minutesUntilReady, rank, score } from './planner.js';
import { recipesFor } from './schedule.js';
import { assess, planShopping } from './shopping.js';

export const GREETING =
  'Hi! I can find a meal from what you have, suggest a swap, or answer a food safety question. Tap one below or type a food.';

export const SUGGESTED_QUESTIONS = [
  'What can I make in a hurry?',
  'What needs using up?',
  'What can I cook without shopping?',
  'Something the kids will like',
  'Plan an easy breakfast for tomorrow',
  'What can I use instead of heavy cream?',
  'How long do leftovers keep?',
  'How hot should chicken get?',
];

const SUGGESTIONS = 3;
const NOTHING_FITS = 'Nothing in the book fits that and everything your home leaves out.';
const COMMON_WORDS =
  /^(what|make|with|cook|dinner|lunch|breakfast|recipe|have|some|tonight|something|should|could|would|that|this|good|want)$/;

/**
 * @typedef {object} Answer
 * @property {string} text
 * @property {string[]} [recipeIds]
 * @property {{ date: string, recipeId: string }} [planBreakfast] A breakfast to put on the plan
 */

export const isMeatless = ({ allergens }) =>
  !['meat', 'fish', 'shellfish'].some((kind) => allergens.has(kind));

/** Fewest things to buy first, then the cheapest. */
const shoppingEffort = ({ missing, cost }) => missing.length * 100 + cost;
const easiestToShop = (recipes) =>
  rank(recipes, (recipe) => -shoppingEffort(assess(recipe))).slice(0, SUGGESTIONS);

/** @returns {Answer} */
const suggest = (text, recipes) =>
  recipes.length ? { text, recipeIds: recipes.map(({ id }) => id) } : { text: NOTHING_FITS };

/** Swaps for a food, without the ones the household avoids. */
function swapsFor(food) {
  const excluded = excludedBy(household());
  const alsoAvoid = alsoAvoidPatterns(household());
  return (substitutions[food] ?? [])
    .filter(
      ({ text, contains }) =>
        !contains.some((allergen) => excluded.includes(allergen)) &&
        !alsoAvoid.some(({ pattern }) => pattern.test(text)),
    )
    .map(({ text }) => text);
}

function answerSubstitution({ foods }) {
  const food = foods.find((name) => substitutions[name]);
  if (!food) {
    return {
      text: foods.length
        ? `I don’t have a swap written for ${foods[0]} yet.`
        : 'Which food are you out of? Type it like this: instead of sour cream.',
    };
  }
  const swaps = swapsFor(food);
  return {
    text: swaps.length
      ? `Instead of ${food}: ${swaps.join(' Or: ')} Check the label of whatever you use.`
      : `Every swap I know for ${food} has something your home leaves out.`,
  };
}

function answerBreakfast() {
  const tomorrow = daysFromToday(1);
  const planned = recipeById(store.kitchen.meals.breakfast[tomorrow]);
  if (planned) {
    return {
      text: `Tomorrow’s breakfast is already ${planned.name}. Change it under Week if you want something else.`,
      recipeIds: [planned.id],
    };
  }
  const [choice] = easiestToShop(
    recipesFor('breakfast').filter((recipe) => minutesUntilReady(recipe) <= 30),
  );
  if (!choice) return { text: NOTHING_FITS };
  return {
    text: `Done. ${choice.name} is planned for tomorrow, ${
      assess(choice).missing.length
        ? 'and what is missing is on your shopping list'
        : 'and you have the main ingredients'
    }.`,
    recipeIds: [choice.id],
    planBreakfast: { date: tomorrow, recipeId: choice.id },
  };
}

function answerBudget() {
  const { cost } = planShopping();
  const { budget } = store.kitchen;
  const advice =
    cost > budget ? 'Raise the budget or take a meal out under Week.' : 'You are within it.';
  return {
    text: `Your shopping list comes to ${aboutDollars(cost)}, and your budget is ${dollars(budget)} a week. ${advice} Prices are estimates.`,
  };
}

function answerUseUp({ options }) {
  const expiring = (recipe) => assess(recipe).expiring;
  const useful = rank(
    options.filter((recipe) => expiring(recipe).length),
    (recipe) => expiring(recipe).length * 1e6 - shoppingEffort(assess(recipe)),
  ).slice(0, SUGGESTIONS);
  if (!useful.length) {
    return { text: 'Nothing I can cook with is close to its date. You are ahead.' };
  }
  const foods = [...new Set(useful.flatMap(expiring))].slice(0, 4);
  return suggest(`These use the ${listWords(foods)} before the date passes.`, useful);
}

function answerNoShopping({ options }) {
  const covered = options.filter((recipe) => !assess(recipe).missing.length);
  return covered.length
    ? suggest(
        'You have the main ingredients for these. Check the oils, spices and sauces.',
        rank(covered, ({ minutes }) => -minutes).slice(0, SUGGESTIONS),
      )
    : suggest(
        'Your kitchen does not cover a whole meal yet. These are the closest.',
        easiestToShop(options),
      );
}

function answerFoods({ foods }) {
  const usingAtLeast = (count) =>
    store.available.filter(
      (recipe) =>
        !isSideDish(recipe) && foods.filter((food) => usesFood(recipe, food)).length >= count,
    );
  const names = listWords(foods.slice(0, 3));
  const withAll = usingAtLeast(foods.length);
  if (withAll.length) {
    return suggest(`Meals with ${names}, starting with what you have.`, easiestToShop(withAll));
  }
  const withSome = foods.length > 1 ? usingAtLeast(1) : [];
  return withSome.length
    ? suggest(
        'Nothing uses all of those together. These use at least one, starting with what you have.',
        easiestToShop(withSome),
      )
    : { text: `No meal in the book uses ${names} and fits your home.` };
}

/** Recipes whose name contains a word from the question. */
function findByName(question) {
  const words = question
    .split(/[^\p{L}]+/u)
    .filter((word) => word.length > 3 && !COMMON_WORDS.test(word))
    .map((word) => word.replace(/s$/, ''));
  return store.available.filter(({ name }) =>
    words.some((word) => name.toLowerCase().includes(word)),
  );
}

/** In order of priority. The first pattern that matches answers the question. */
const TOPICS = [
  {
    pattern:
      /instead|substitut|replace|swap|(ran|run|am|i'm|we're|are) out|don't have|do not have|without any|alternative/,
    except: /without shopping/,
    answer: answerSubstitution,
  },
  {
    pattern: /breakfast.*(plan|tomorrow)|(plan|tomorrow).*breakfast/,
    answer: answerBreakfast,
  },
  { pattern: /budget|how much|spend/, answer: answerBudget },
  {
    pattern: /use up|using up|use first|go(ing)? (off|bad)|expir|waste/,
    answer: answerUseUp,
  },
  {
    pattern: /without (shopping|buying|going)|nothing to buy|what i have|already have|no shopping/,
    answer: answerNoShopping,
  },
  {
    pattern: /kid|child|picky|daughter|son\b/,
    answer: ({ options }) =>
      suggest(
        'Familiar and mild, starting with what you have.',
        easiestToShop(options.filter(({ kidFriendly }) => kidFriendly)),
      ),
  },
  {
    pattern: /vegetarian|meatless|veggie|no meat|without meat/,
    answer: ({ options }) =>
      suggest('No meat or fish in these.', easiestToShop(options.filter(isMeatless))),
  },
  {
    pattern: /hurry|quick|fast|easy|short on time|\b(15|20|30) min/,
    answer: ({ options }) =>
      suggest(
        'All on the table in 30 minutes or less, starting with what you have.',
        easiestToShop(options.filter(isQuick)),
      ),
  },
  {
    pattern: /cheap|save money|inexpensive/,
    answer: ({ options }) =>
      suggest(
        'These need the least from the store.',
        rank(options, (recipe) => -assess(recipe).cost).slice(0, SUGGESTIONS),
      ),
  },
];

const mealIn = (question) => {
  if (/breakfast/.test(question)) return 'breakfast';
  return /lunch/.test(question) ? 'lunch' : 'dinner';
};

/** @returns {Answer} */
export function answerQuestion(question) {
  const text = question.toLowerCase().replace(/’/g, "'");
  const safety = safetyAnswers.find(
    ({ pattern, except }) => pattern.test(text) && !except?.test(text),
  );
  if (safety) return { text: safety.answer };

  const context = { foods: findFoodsIn(text), options: recipesFor(mealIn(text)) };
  const topic = TOPICS.find(({ pattern, except }) => pattern.test(text) && !except?.test(text));
  if (topic) return topic.answer(context);
  if (context.foods.length) return answerFoods(context);

  const named = findByName(text);
  if (named.length) return suggest('I found these in the book.', easiestToShop(named));
  if (
    /dinner|tonight|what (should|can|could) (i|we) (make|cook|eat)|hungry|lunch|breakfast/.test(
      text,
    )
  ) {
    const best = rank(context.options, (recipe) => score(recipe, assess(recipe)));
    return suggest('Good fits for what you have.', best.slice(0, SUGGESTIONS));
  }
  return {
    text: 'I don’t have an answer written for that. Try a food, such as chicken, a swap, such as instead of milk, or one of the questions below.',
  };
}
