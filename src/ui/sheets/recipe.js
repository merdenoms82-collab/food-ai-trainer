import { describeConflicts } from '../../domain/allergens.js';
import { foodTitle, foods, isSideDish, quantityLabel, recipeById } from '../../domain/catalog.js';
import {
  hasExpired,
  quantityAtHome,
  quantityNeeded,
  setQuantityAtHome,
  stepFor,
} from '../../domain/pantry.js';
import {
  buyStaple,
  haveStaple,
  isStapleListed,
  staplesIn,
  staplesToCheck,
} from '../../domain/staples.js';
import { fillDinners } from '../../domain/planner.js';
import { readyPrep } from '../../domain/prep-day.js';
import { BATCH_SIZES, defaultBatch } from '../../domain/scaling.js';
import {
  conflictsAtHome,
  pickDinner,
  recipesFor,
  toggleSide,
  uncookedDays,
} from '../../domain/schedule.js';
import { assess } from '../../domain/shopping.js';
import { mealDayLabel, today } from '../../lib/dates.js';
import { $, dialogs } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { capitalize, listWords, peopleCount } from '../../lib/text.js';
import { RATINGS_CHECKED } from '../../config.js';
import { applyHousehold, household, markUndo, store } from '../../state/store.js';
import {
  costSummary,
  favoriteButton,
  labelNote,
  mixJar,
  plate,
  ratingWithSource,
  reasonFor,
  servings,
  stars,
  temperatureNote,
  timeLine,
} from '../components.js';
import { on } from '../events.js';
import { refresh, saveKitchen } from '../screen.js';
import { closeSheet, openSheet, refreshSheet } from '../sheet.js';
import { toast } from '../toast.js';

const SPICY_FOODS = ['cayenne pepper', 'hot sauce', 'red pepper flakes'];

/** The open recipe, and which of its ingredients is being edited. */
const open = { recipeId: undefined, ingredient: undefined };

/* Ingredients, and what is at home */

const isToCheck = (ingredient) =>
  staplesToCheck([{ name: '', ingredients: [ingredient] }]).length > 0;
const isStaple = ({ food, amount }) => foods[food].staple || !amount;

const roundUpToQuarter = (value) => Math.ceil(value * 4 - 1e-6) / 4;

function ingredientStatus(ingredient, { missing, topUps }) {
  const { food } = ingredient;
  if (isStaple(ingredient)) {
    if (staplesIn(ingredient).some(isStapleListed)) return ['On your list', 'urgent'];
    return isToCheck(ingredient) ? ['Check', 'urgent'] : ['Staple', 'muted'];
  }
  if (food in topUps) {
    return [`Buy ${quantityLabel(food, roundUpToQuarter(topUps[food]))} more`, 'urgent'];
  }
  return missing.includes(food) ? ['Buy', 'urgent'] : ['Have it', 'positive'];
}

const editorChip = (action, value, label, isPressed) =>
  html`<button class="chip" data-click="${action}" data-value="${value}" aria-pressed="${String(isPressed)}">${label}</button>`;

function stapleEditor(ingredient) {
  const staples = staplesIn(ingredient);
  const isListed = staples.some(isStapleListed);
  const isUnknown = isToCheck(ingredient);
  if (!staples.length) return html`<p class="small muted">You may not need this one.</p>`;
  return html`
    <p class="small muted">${isUnknown ? 'Is this in your kitchen?' : 'DarsNest remembers this until you run out.'}</p>
    <div class="chips chips--wrap">
      ${editorChip('set-staple', 'have', 'I have it', !isListed && !isUnknown)}
      ${editorChip('set-staple', 'out', 'I’m out, add to list', isListed)}
    </div>
  `;
}

function quantityEditor(recipe, { food }) {
  const atHome = quantityAtHome(food);
  const pack = quantityLabel(food, foods[food].packSize);
  return html`
    <div class="row row--between">
      <span>At home<br><b>${atHome ? quantityLabel(food, atHome) : 'None'}</b></span>
      <span class="stepper">
        <button data-click="step-at-home" data-direction="-1" aria-label="Less ${food} at home" ${atHome ? '' : 'disabled'}>−</button>
        <button data-click="step-at-home" data-direction="1" aria-label="More ${food} at home">+</button>
      </span>
    </div>
    ${hasExpired(food) && html`<p class="small urgent">Some of yours is past its date, so it is not counted.</p>`}
    <div class="chips chips--wrap">
      ${editorChip('set-at-home', 'enough', 'Enough for this', atHome >= quantityNeeded(recipe, food))}
      ${editorChip('set-at-home', 'pack', `Add a pack, ${pack}`, false)}
      ${editorChip('set-at-home', 'none', 'None', !atHome)}
    </div>
  `;
}

function ingredientRow(recipe, ingredient, index, usage) {
  const isOpen = open.ingredient === index;
  const [status, tone] = ingredientStatus(ingredient, usage);
  return html`
    <li>
      <button class="ingredient" data-click="edit-ingredient" data-index="${index}" aria-expanded="${String(isOpen)}">
        <span><b>${ingredient.label}</b> <span class="muted">${ingredient.measure}</span></span>
        <span class="ingredient__status ${tone}">${status}</span>
      </button>
      ${
        isOpen &&
        html`<div class="ingredient-editor">${
          isStaple(ingredient) ? stapleEditor(ingredient) : quantityEditor(recipe, ingredient)
        }</div>`
      }
    </li>
  `;
}

const openIngredient = () => recipeById(open.recipeId).ingredients[open.ingredient];

/* The rest of the sheet */

/** The meals a recipe is offered for, the likeliest first. */
function mealsFor(recipe) {
  if (recipe.category === 'breakfast') return ['breakfast', 'lunch', 'dinner'];
  if (isSideDish(recipe)) return ['dinner'];
  return recipesFor('lunch').includes(recipe)
    ? ['lunch', 'dinner', 'breakfast']
    : ['dinner', 'lunch', 'breakfast'];
}

const planSelect = (recipe) => html`
  <select class="button button--secondary" id="plan-recipe" data-change="plan-recipe" data-recipe="${recipe.id}"
    aria-label="Add to my week">
    <option value="">Add to my week</option>
    ${mealsFor(recipe).map(
      (meal) =>
        html`<optgroup label="${capitalize(meal)}">${uncookedDays(meal).map(
          (date) =>
            html`<option value="${meal}:${date}">${mealDayLabel(date, meal)}${meal !== 'dinner' && `, ${meal}`}</option>`,
        )}</optgroup>`,
    )}
  </select>
`;

function batchControl(recipe) {
  const { batch, servingsMade, servingsEaten } = recipe;
  const { size } = household();
  const leftOver = servingsMade - servingsEaten;
  let fit = `Just right for ${peopleCount(servingsEaten)}`;
  if (leftOver > 0) fit = `${peopleCount(servingsEaten)} tonight, ${leftOver} left over`;
  else if (servingsMade < size) fit = `Not enough for ${peopleCount(size)}`;

  const index = BATCH_SIZES.indexOf(batch);
  const button = (direction, sign, label) => html`
    <button data-click="change-batch" data-recipe="${recipe.id}" data-direction="${direction}" aria-label="${label}"
      ${BATCH_SIZES[index + direction] ? '' : 'disabled'}>${sign}</button>
  `;
  return html`
    <div class="note row row--between">
      <span><b>Makes ${servings(servingsMade)}</b><br><span class="small muted">${fit}</span></span>
      <span class="stepper">${button(-1, '−', 'Make less')}${button(1, '+', 'Make more')}</span>
    </div>
  `;
}

function methodNotes(recipe) {
  const { batch, id, kidFriendly } = recipe;
  const pan =
    batch < 1
      ? 'smaller pan and check for doneness early'
      : 'bigger pan or two, and expect it to take longer';
  const prepared = readyPrep().filter(({ recipeIds }) => recipeIds.includes(id));
  const spicy = kidFriendly
    ? SPICY_FOODS.filter((food) => recipe.ingredients.some((item) => item.food === food))
    : [];
  return html`
    ${batch !== 1 && html`<p class="muted small">Amounts are set for this batch. Use a ${pan}.</p>`}
    ${
      prepared.length > 0 &&
      html`<p class="note small"><b>Already prepped:</b> ${prepared.map(({ title }) => title).join('; ')}.</p>`
    }
    ${
      spicy.length > 0 &&
      html`<p class="note small"><b>Cooking for kids?</b> Leave out the ${listWords(spicy)} for a mild version.</p>`
    }
    ${temperatureNote(recipe)}
  `;
}

function ratingLine({ source }) {
  if (!source.rating) {
    const site = source.url
      ? html`<a href="${source.url}" target="_blank" rel="noopener">${source.site}</a>`
      : `a ${source.site} cookbook`;
    return html`
      <p>
        Based on a recipe from ${site}<span class="muted">. The original has no star rating that we
        know of.</span>
      </p>
      ${source.adapted && html`<p><b>What we changed:</b> ${source.adapted}</p>`}
    `;
  }
  return html`
    <p>
      ${stars({ source })} from ${source.votes.toLocaleString('en-US')} ratings on
      <a href="${source.url}" target="_blank" rel="noopener">${source.site}</a><span class="muted">.
      The original serves ${source.servings}. The rating is for their recipe, not this version, as of
      ${source.checked ?? RATINGS_CHECKED}.</span>
    </p>
  `;
}

function photoCredit({ photo }) {
  if (!photo) return '';
  const { credit, page, license, licenseUrl, brightened } = photo;
  return html`
    <p class="muted small">
      Photo: <a href="${page}">${credit}</a>${
        license &&
        html`, <a href="${licenseUrl}">${license}</a>, cropped${brightened && ' and brightness adjusted'}`
      }
    </p>
  `;
}

const familyOrigin = ({ id }) => html`
  <p class="muted small">
    Your family recipe. DarsNest only knows what you typed, so check it for anything your home leaves
    out.
  </p>
  <p class="muted small">Cooking time and prices are our estimates.</p>
  <div class="row row--wrap">
    <button class="button button--secondary" data-click="edit-family-recipe" data-recipe="${id}">Change this recipe</button>
    <button class="link" data-click="delete-family-recipe" data-recipe="${id}">Delete it</button>
  </div>
`;

const publishedOrigin = (recipe) => html`
  ${ratingLine(recipe)}
  <p class="muted small">Cooking time and prices are our estimates.</p>
  ${photoCredit(recipe)}
`;

function recipeSheet() {
  const recipe = recipeById(open.recipeId);
  if (!recipe) return null;
  const { id, name } = recipe;
  const usage = assess(recipe);
  const conflicts = describeConflicts(conflictsAtHome(recipe));
  const { favorites, notes, cooked } = store.kitchen;
  const isCookedToday = cooked.some((entry) => entry.date === today() && entry.recipeId === id);
  return html`
    <div class="cover">${plate(recipe)}${favoriteButton(recipe, favorites[id])}</div>
    ${conflicts && html`<p class="warning"><b>Not for your household.</b> This ${conflicts}.</p>`}
    <div class="stack stack--tight">
      <h2 class="recipe-title">${name}</h2>
      <p class="recipe-facts">${timeLine(recipe)}</p>
      ${
        recipe.source.rating &&
        html`<p class="muted small">
          ${ratingWithSource(recipe)}, for the original recipe. ${recipe.changes ? `Ours is ${recipe.changes}, to suit your household. The photo shows the original.` : 'Ours is adapted from it.'}
        </p>`
      }
      <p class="muted">${reasonFor(recipe, usage)}</p>
    </div>
    <div class="button-grid">
      ${!isCookedToday && html`<button class="button" data-click="start-cooking" data-recipe="${id}">Start cooking</button>`}
      <button class="button button--secondary" data-click="open-log-meal" data-recipe="${id}">We made this</button>
      ${planSelect(recipe)}
    </div>
    <section>
      ${batchControl(recipe)}
      <h3 class="section-title">Ingredients</h3>
      <p class="muted small">Tap one to change what you have at home.</p>
      <ul class="list">${recipe.ingredients.map((ingredient, i) => ingredientRow(recipe, ingredient, i, usage))}</ul>
      ${labelNote(recipe)}
    </section>
    ${recipe.jar && mixJar(recipe.jar)}
    <section class="stack stack--tight">
      <h3 class="section-title">Method</h3>
      ${methodNotes(recipe)}
      <ol class="method">${recipe.steps.map((step) => html`<li>${step}</li>`)}</ol>
    </section>
    <section class="stack stack--tight">
      <h3 class="section-title">What it costs</h3>
      ${costSummary(recipe)}
    </section>
    <section class="stack stack--tight">
      <label for="recipe-note"><h3 class="section-title">Your note</h3></label>
      <textarea class="field" id="recipe-note" data-input="recipe-note" data-recipe="${id}" rows="2" maxlength="400"
        placeholder="Less salt next time, the kids loved it">${notes[id]}</textarea>
    </section>
    <div class="recipe-source">${recipe.family ? familyOrigin(recipe) : publishedOrigin(recipe)}</div>
  `;
}

export function openRecipe(recipeId) {
  open.recipeId = recipeId;
  open.ingredient = undefined;
  openSheet(recipeSheet);
}

function refreshAll() {
  refresh();
  refreshSheet();
}

function changeAtHome(food, quantity) {
  markUndo();
  setQuantityAtHome(food, quantity);
  refreshAll();
  const atHome = quantityAtHome(food);
  const amount = `${quantityLabel(food, atHome)}${foods[food].unit === 'whole' ? '' : ' of'} ${food}`;
  toast(atHome ? `Pantry: ${amount}` : `${foodTitle(food)} taken out of your pantry`, {
    canUndo: true,
  });
}

/** Puts a recipe on the plan from its own page. Returns what was done. */
function addToPlan(recipe, meal, date) {
  const { meals, sides } = store.kitchen;
  const day = mealDayLabel(date, meal);
  if (meal !== 'dinner') {
    meals[meal][date] = recipe.id;
    return `${day}, ${meal}: ${recipe.name}`;
  }
  if (isSideDish(recipe)) {
    if (!sides[date]?.includes(recipe.id)) toggleSide(date, recipe.id);
    return `${day}: ${recipe.name} goes with dinner`;
  }
  for (const [other, planned] of Object.entries(meals.dinner)) {
    if (planned === recipe.id) meals.dinner[other] = null;
  }
  pickDinner(date, recipe.id);
  fillDinners();
  return `${day}: ${recipe.name}`;
}

on('click', {
  'open-recipe': ({ recipe }) => openRecipe(recipe),
  'edit-ingredient'({ index }) {
    const isOpen = open.ingredient === Number(index);
    open.ingredient = isOpen ? undefined : Number(index);
    refreshSheet();
    $('.ingredient-editor', dialogs.sheet)?.scrollIntoView({ block: 'nearest' });
  },
  'set-at-home'({ value }) {
    const { food } = openIngredient();
    const atHome = quantityAtHome(food);
    const needed = quantityNeeded(recipeById(open.recipeId), food);
    if (value === 'enough' && atHome >= needed) return;
    const quantities = { enough: needed, pack: atHome + foods[food].packSize, none: 0 };
    changeAtHome(food, quantities[value]);
  },
  'step-at-home'({ direction }) {
    const { food } = openIngredient();
    changeAtHome(food, quantityAtHome(food) + Number(direction) * stepFor(food));
  },
  'set-staple'({ value }) {
    const ingredient = openIngredient();
    const staples = staplesIn(ingredient);
    const isOut = value === 'out';
    if (!staples.length || (isOut && staples.every(isStapleListed))) return;
    markUndo();
    for (const staple of staples) {
      if (isOut) buyStaple(staple);
      else haveStaple(staple.key);
    }
    refreshAll();
    const names = listWords(staples.map(({ name }) => name));
    toast(isOut ? `On your shopping list: ${names}` : `At home: ${names}`, {
      canUndo: true,
    });
  },
  'change-batch'({ recipe: id, direction }) {
    const { batches } = store.kitchen;
    const recipe = recipeById(id);
    const batch = BATCH_SIZES[BATCH_SIZES.indexOf(recipe.batch) + Number(direction)];
    if (batch === defaultBatch(recipe, household().size)) delete batches[id];
    else batches[id] = batch;
    applyHousehold();
    refreshAll();
  },
});

on('input', {
  'recipe-note'({ recipe }, { value }) {
    const { notes } = store.kitchen;
    const note = value.trim();
    if (note) notes[recipe] = note;
    else delete notes[recipe];
    saveKitchen();
  },
});

on('change', {
  'plan-recipe'({ recipe }, { value }) {
    if (!value) return;
    const [meal, date] = value.split(':');
    markUndo();
    const message = addToPlan(recipeById(recipe), meal, date);
    closeSheet();
    refresh();
    toast(message, { canUndo: true });
  },
});
