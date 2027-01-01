/** The form for a household's own recipes. */
import { parseIngredient } from '../../domain/ingredient-parser.js';
import { deleteFamilyRecipe } from '../../domain/schedule.js';
import { $, $$ } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { applyHousehold, household, markUndo, store } from '../../state/store.js';
import { on } from '../events.js';
import { refresh } from '../screen.js';
import { closeSheet, openSheet } from '../sheet.js';
import { toast } from '../toast.js';
import { openRecipe } from './recipe.js';

const KINDS = [
  ['mine', 'Dinner'],
  ['breakfast', 'Breakfast'],
  ['lunch', 'Lunch'],
  ['side', 'Side'],
];
const MOST_SERVINGS = 40;
const MOST_MINUTES = 24 * 60;
const MOST_INGREDIENTS = 60;
const MOST_STEPS = 40;

/** What is typed is kept until it is saved, also when the sheet is closed by mistake. */
let draft = null;

const emptyDraft = () => ({
  id: undefined,
  name: '',
  category: 'mine',
  servings: String(household().size),
  minutes: '45',
  ingredients: '',
  steps: '',
});

const ingredientLine = ({ label, measure }) =>
  /taste|as needed/.test(measure) || !measure ? label : `${measure} ${label}`;

const draftFrom = (recipe) => ({
  id: recipe.id,
  name: recipe.name,
  category: recipe.category,
  servings: String(recipe.servings),
  minutes: String(recipe.minutes),
  ingredients: recipe.written ?? recipe.ingredients.map(ingredientLine).join('\n'),
  steps: recipe.steps.join('\n'),
});

const INGREDIENTS_EXAMPLE = '2 lb ground beef\n1 onion, chopped\n1 can tomato soup';
const STEPS_EXAMPLE = 'Brown the beef with the onion.\nStir in the soup and simmer 20 minutes.';

const recipeForm = () => html`
  <h2>${draft.id ? 'Change your recipe' : 'Add a family recipe'}</h2>
  <form class="stack" data-submit="save-family-recipe" novalidate>
    <label for="family-name">Name
      <input class="field" id="family-name" data-input="family-recipe" data-field="name" maxlength="60"
        value="${draft.name}" placeholder="Grandma’s pot roast" autocomplete="off">
    </label>
    <div class="stack stack--tight">
      <p>What kind of meal?</p>
      <div class="chips chips--wrap" role="group" aria-label="Kind of meal">${KINDS.map(
        ([id, label]) =>
          html`<button type="button" class="chip" data-click="set-family-kind" data-kind="${id}" aria-pressed="${String(draft.category === id)}">${label}</button>`,
      )}</div>
    </div>
    <div class="button-grid">
      <label for="family-servings">How many it feeds
        <input class="field" id="family-servings" data-input="family-recipe" data-field="servings" type="number"
          inputmode="numeric" min="1" max="${MOST_SERVINGS}" value="${draft.servings}">
      </label>
      <label for="family-minutes">Minutes, start to finish
        <input class="field" id="family-minutes" data-input="family-recipe" data-field="minutes" type="number"
          inputmode="numeric" min="1" max="${MOST_MINUTES}" value="${draft.minutes}">
      </label>
    </div>
    <label for="family-ingredients">Ingredients, one on each line
      <textarea class="field" id="family-ingredients" data-input="family-recipe" data-field="ingredients" rows="7"
        maxlength="4000" placeholder="${INGREDIENTS_EXAMPLE}">${draft.ingredients}</textarea>
    </label>
    <label for="family-steps">Steps, one on each line
      <textarea class="field" id="family-steps" data-input="family-recipe" data-field="steps" rows="7"
        maxlength="8000" placeholder="${STEPS_EXAMPLE}">${draft.steps}</textarea>
    </label>
    <p class="muted small">
      Ingredients go on your shopping list like any other meal. Foods DarsNest doesn’t know yet get a
      guessed price.
    </p>
    <p class="warning" id="family-error" role="alert" hidden></p>
    <button class="button">Save recipe</button>
  </form>
`;

const linesOf = (text) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

const isBetween = (value, min, max) => value >= min && value <= max;

/** @returns {{ field: string, message: string } | undefined} The first thing that is missing */
function findProblem({ name, servings, minutes, ingredients }) {
  if (!name.trim()) return { field: 'name', message: 'Give your recipe a name.' };
  if (!isBetween(Math.round(servings), 1, MOST_SERVINGS)) {
    return {
      field: 'servings',
      message: `How many people does it feed? Use a number from 1 to ${MOST_SERVINGS}.`,
    };
  }
  if (!isBetween(Math.round(minutes), 1, MOST_MINUTES)) {
    return { field: 'minutes', message: 'How many minutes does it take, start to finish?' };
  }
  if (!linesOf(ingredients).length) {
    return {
      field: 'ingredients',
      message: 'Add at least one ingredient, so it can go on your shopping list.',
    };
  }
  return undefined;
}

function saveDraft() {
  const { familyRecipes, customFoods } = store.kitchen;
  const newFoods = {};
  const recipe = {
    id: draft.id ?? `my_${Date.now().toString(36)}`,
    name: draft.name.trim().slice(0, 60),
    category: draft.category,
    servings: Math.round(draft.servings),
    minutes: Math.round(draft.minutes),
    ingredients: linesOf(draft.ingredients)
      .slice(0, MOST_INGREDIENTS)
      .map((line) => parseIngredient(line, newFoods))
      .filter(Boolean),
    steps: linesOf(draft.steps)
      .slice(0, MOST_STEPS)
      .map((step) => step.replace(/^\d+[.)]\s+/, '')),
    written: draft.ingredients.trim(),
  };
  Object.assign(customFoods, newFoods);
  const index = familyRecipes.findIndex(({ id }) => id === recipe.id);
  if (index < 0) familyRecipes.push(recipe);
  else familyRecipes[index] = recipe;
  applyHousehold();
  return recipe;
}

on('click', {
  'add-family-recipe'() {
    if (!draft || draft.id) draft = emptyDraft();
    openSheet(recipeForm());
  },
  'edit-family-recipe'({ recipe }) {
    draft = draftFrom(store.kitchen.familyRecipes.find(({ id }) => id === recipe));
    openSheet(recipeForm());
  },
  'set-family-kind'({ kind }) {
    draft.category = kind;
    for (const button of $$('[data-kind]')) {
      button.setAttribute('aria-pressed', String(button.dataset.kind === kind));
    }
  },
  'delete-family-recipe'({ recipe }) {
    markUndo();
    const { name } = deleteFamilyRecipe(recipe);
    applyHousehold();
    closeSheet();
    refresh();
    toast(`${name} deleted`, { canUndo: true });
  },
});

on('input', {
  'family-recipe'({ field }, { value }) {
    draft[field] = value;
  },
});

on('submit', {
  'save-family-recipe'() {
    const problem = findProblem(draft);
    if (problem) {
      const error = $('#family-error');
      error.textContent = problem.message;
      error.hidden = false;
      $(`#family-${problem.field}`).focus();
      return;
    }
    markUndo();
    const isChange = Boolean(draft.id);
    const { id, name } = saveDraft();
    draft = null;
    refresh();
    openRecipe(id);
    toast(isChange ? 'Recipe changed' : `${name} is in your book`, { canUndo: true });
  },
});
