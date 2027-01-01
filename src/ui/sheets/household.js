/** Who is eating and what they leave out, in the household sheet and during setup. */
import { MAX_HOUSEHOLD } from '../../config.js';
import {
  AVOIDABLE,
  DIETS,
  allergenLabel,
  readAlsoAvoid,
  unknownAvoided,
} from '../../domain/allergens.js';
import { canServe, isMainDish, recipes } from '../../domain/catalog.js';
import { fillDinners } from '../../domain/planner.js';
import { conflictingMeals } from '../../domain/schedule.js';
import { $, dialogs, render } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { countOf, listWords, plural } from '../../lib/text.js';
import { applyHousehold, household, markUndo, store } from '../../state/store.js';
import { on } from '../events.js';
import { refresh } from '../screen.js';
import { refreshSetup } from '../setup.js';
import { closeSheet, openSheet, refreshSheet } from '../sheet.js';
import { toast } from '../toast.js';

const FEW_DINNERS = 6;
const TYPING_PAUSE = 400;
let typing;

/** Changes are made to a copy, and only count once they are saved. @type {import('../../types.js').Household} */
let draft;

export const editHousehold = (current) => {
  draft = structuredClone(current);
};
export const draftSize = () => draft.size;

function fittingDinners() {
  const count = recipes.filter((recipe) => isMainDish(recipe) && canServe(recipe, draft)).length;
  if (!count) return 'No dinner fits all of that. Try leaving out less.';
  if (count > FEW_DINNERS) return `${count} dinners fit.`;
  return `Only ${countOf(count, 'dinner')} ${plural(count, 'fits', 'fit')}. Some nights will stay open.`;
}

/** What the typed words did, so a word that does nothing never looks as if it worked. */
function typedWords() {
  const allergens = [...new Set(readAlsoAvoid(draft).flatMap(({ excludes }) => excludes))];
  const unknown = unknownAvoided(draft, recipes);
  return html`
    ${allergens.length > 0 && html`<p class="small">Also leaving out: ${allergens.map(allergenLabel).join(', ')}.</p>`}
    ${
      unknown.length > 0 &&
      html`
      <p class="warning small">
        <b>Not left out: ${listWords(unknown)}.</b> No recipe uses that word, so DarsNest cannot check
        for it. Try another word, and read each recipe and label yourself.
      </p>
    `
    }
  `;
}

/** Added to the message after saving. */
export function unknownNote() {
  const unknown = unknownAvoided(household(), recipes);
  return unknown.length ? `. DarsNest cannot check for ${listWords(unknown)}` : '';
}

export const sizeEditor = () => html`
  <div class="counter">
    <button data-click="change-size" data-direction="-1" aria-label="One less" ${draft.size <= 1 ? 'disabled' : ''}>−</button>
    <b aria-live="polite">${draft.size}</b>
    <button data-click="change-size" data-direction="1" aria-label="One more" ${draft.size >= MAX_HOUSEHOLD ? 'disabled' : ''}>+</button>
  </div>
`;

const choiceChip = (action, { id, label }, isPressed) =>
  html`<button class="chip" data-click="${action}" data-value="${id}" aria-pressed="${String(isPressed)}">${label}</button>`;

export const dietEditor = () => html`
  <div class="chips chips--wrap" role="group" aria-label="How you eat">
    ${DIETS.map((diet) => choiceChip('choose-diet', diet, draft.diet === diet.id))}
  </div>
  <h3>Leave out</h3>
  <div class="chips chips--wrap" role="group" aria-label="Leave out">
    ${AVOIDABLE.map((choice) => choiceChip('toggle-avoided', choice, draft.avoid.includes(choice.id)))}
  </div>
  <label for="also-avoid">Anything else, such as mushrooms or cilantro
    <input class="field" id="also-avoid" data-input="also-avoid" maxlength="120" value="${draft.alsoAvoid}" autocomplete="off">
  </label>
  <div id="typed-words" role="status">${typedWords()}</div>
  <p class="muted small" id="fitting-dinners" role="status">${fittingDinners()}</p>
  <p class="muted small">
    DarsNest checks each recipe’s ingredients, not the packages you buy. For an allergy, always read
    the label.
  </p>
`;

const householdSheet = () => html`
  <h2>Your household</h2>
  <h3>Who is eating?</h3>
  ${sizeEditor()}
  <h3>How do you eat?</h3>
  ${dietEditor()}
  <button class="button" data-click="save-household">Save</button>
  <button class="link" data-click="open-backup">Backup and delete</button>
`;

/** Puts the draft in use. Planned meals that no longer fit stay in the plan, marked. */
export function applyDraft() {
  store.kitchen.household = { ...structuredClone(draft), alsoAvoid: draft.alsoAvoid.trim() };
  applyHousehold();
  fillDinners();
}

function refreshEditor() {
  if (dialogs.setup.open) refreshSetup();
  else refreshSheet();
}

on('click', {
  'open-household'() {
    editHousehold(household());
    openSheet(householdSheet);
  },
  'change-size'({ direction }) {
    draft.size = Math.min(MAX_HOUSEHOLD, Math.max(1, draft.size + Number(direction)));
    refreshEditor();
  },
  'choose-diet'({ value }) {
    draft.diet = value;
    refreshEditor();
  },
  'toggle-avoided'({ value }) {
    draft.avoid = draft.avoid.includes(value)
      ? draft.avoid.filter((id) => id !== value)
      : [...draft.avoid, value];
    refreshEditor();
  },
  'save-household'() {
    markUndo();
    applyDraft();
    closeSheet();
    refresh();
    const count = conflictingMeals().length;
    const conflicts = `. ${count} planned ${plural(count, 'meal has', 'meals have')} something you leave out`;
    toast(`Household saved${count ? conflicts : ''}${unknownNote()}`, { canUndo: true });
  },
});

on('input', {
  'also-avoid'(_, { value }) {
    draft.alsoAvoid = value;
    // Waits for a pause, so half a word is not reported as unknown.
    clearTimeout(typing);
    typing = setTimeout(() => {
      if (!$('#typed-words')) return;
      render($('#typed-words'), typedWords());
      $('#fitting-dinners').textContent = fittingDinners();
    }, TYPING_PAUSE);
  },
});
