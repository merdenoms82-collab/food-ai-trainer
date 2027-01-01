/** The welcome screen, agreeing to the terms, and the four setup questions. */
import { DEFAULT_HOUSEHOLD } from '../config.js';
import { recipeById } from '../domain/catalog.js';
import { fillDinners, planDinners } from '../domain/planner.js';
import { isEatingOut, isHandPicked, plannedRecipe } from '../domain/schedule.js';
import { today, weekAhead } from '../lib/dates.js';
import { isApplePhone, isFramed, isInAppBrowser, isInstalled } from '../lib/device.js';
import { $, closeDialog, dialogs, openDialog, render } from '../lib/dom.js';
import { html, trusted } from '../lib/html.js';
import { dollars } from '../lib/text.js';
import { agree, hasAgreed } from '../state/agreement.js';
import {
  applyHousehold,
  emptyKitchen,
  markUndo,
  sampleKitchen,
  snapshot,
  store,
  undo,
  useKitchen,
} from '../state/store.js';
import { addFoodForm, progressBar } from './components.js';
import { on } from './events.js';
import { contactInstruction, legalTexts } from './pages/legal.js';
import { budgetSlider } from './pages/week.js';
import { quickAdd } from './quick-add.js';
import { goTo, refresh, saveKitchen } from './screen.js';
import {
  applyDraft,
  dietEditor,
  draftSize,
  editHousehold,
  sizeEditor,
  unknownNote,
} from './sheets/household.js';
import { closeSheet, openSheet } from './sheet.js';
import { toast } from './toast.js';

const { setup } = dialogs;
const NEW_HOUSEHOLD = { ...DEFAULT_HOUSEHOLD, size: 2 };
/** Planned on the first evening, when the household can eat it. It matches the welcome photo. */
const FIRST_DINNER = 'r_salmon_veg';

let step = 0;
/** The kitchen to go back to when setup is closed. Null when there is none. */
let previousKitchen = null;
let isNewKitchen = false;

/* Welcome and terms */

/**
 * Every Home Screen icon, and every app's own browser, keeps its own kitchen. This is said
 * before anyone types theirs in.
 */
function placeNote() {
  if (isFramed || isInstalled()) return '';
  if (isInAppBrowser) {
    return html`<p class="note small">
      <b>Open this in ${isApplePhone ? 'Safari' : 'Chrome'} first.</b> You are in another app’s
      browser, and a kitchen set up here stays here. Look for a menu button, then “Open in browser”.
    </p>`;
  }
  return (
    isApplePhone &&
    html`<p class="note small">
      <b>On an iPhone or iPad? Add the icon first.</b> Tap Share, then Add to Home Screen, and set up
      your kitchen from the new icon. The icon keeps its own kitchen, so one set up here will not be in
      it.
    </p>`
  );
}

function welcome() {
  const isReturning = store.kitchen.household !== null;
  return html`
    <div class="welcome">
      <img class="welcome__photo" src="images/welcome.jpg" alt="Seared salmon with asparagus on a plate">
      <div class="welcome__text">
        <b class="logo logo--large">${trusted($('#header .logo').innerHTML)}</b>
        <h1 tabindex="-1" autofocus>Dinner from what you already have.</h1>
        <p>
          Tell it what is in your kitchen. It picks tonight’s meal, writes the shopping list and counts
          what you save by staying in.
        </p>
        ${!isReturning && placeNote()}
        <button class="button" data-click="leave-welcome">${isReturning ? 'Open my kitchen' : 'Set up my kitchen'}</button>
        ${
          !isReturning &&
          !previousKitchen &&
          html`<button class="link" data-click="use-sample-kitchen">Look around a sample kitchen first</button>`
        }
      </div>
    </div>
  `;
}

const agreement = (next) => html`
  <div class="agreement">
    <h1 tabindex="-1" autofocus>Before you start</h1>
    <p>
      DarsNest helps you plan meals. It can miss allergens, so always read the label. Prices, times and
      use-by dates are estimates.
    </p>
    <p>
      It is a beta, so ${contactInstruction('email')} when something looks wrong. Your kitchen is saved in
      this browser only.
    </p>
    <p class="muted">
      By tapping <b>I agree and continue</b>, you confirm you are 18 or older and accept the
      <button class="link link--inline" data-click="read-legal" data-text="terms">Terms of use</button>.
      Our <button class="link link--inline" data-click="read-legal" data-text="privacy">Privacy page</button>
      explains what is saved.
    </p>
    <button class="button" data-click="agree" data-next="${next}">I agree and continue</button>
  </div>
`;

/** Runs an action, after asking to agree to the terms if that has not been done. */
const afterAgreement = (action) => () => {
  if (hasAgreed()) {
    next[action]();
    return;
  }
  render(setup, agreement(action));
  setup.scrollTop = 0;
};

const next = {
  setup() {
    if (store.kitchen.household) {
      finish();
      saveKitchen();
    } else {
      openSetup();
    }
  },
  sample() {
    previousKitchen = null;
    useKitchen(sampleKitchen());
    const canServeFirst = store.available.includes(recipeById(FIRST_DINNER));
    store.kitchen.meals.dinner = planDinners(canServeFirst ? { [today()]: FIRST_DINNER } : {});
    finish();
    refresh({ toTop: true });
    toast('This is a sample kitchen');
  },
};

/* The questions */

const budgetPerPerson = () =>
  `${dollars(store.kitchen.budget / 7 / draftSize())} a person each day. You can change it any time under Week.`;

const QUESTIONS = [
  () => html`
    <h1>Who is eating?</h1>
    <p class="muted">Recipes, shopping and savings are all sized to this.</p>
    ${sizeEditor()}
  `,
  () => html`<h1>How do you eat?</h1>${dietEditor()}`,
  () => html`
    <h1>What is your grocery budget for a week?</h1>
    <b class="figure positive" id="setup-budget-amount">${dollars(store.kitchen.budget)}</b>
    ${budgetSlider({ id: 'setup-budget', name: 'setup-budget', label: 'Weekly grocery budget' })}
    <p class="muted" id="setup-budget-share">${budgetPerPerson()}</p>
  `,
  () => html`
    <h1>What is in your kitchen?</h1>
    <p class="muted">Tap what you have, or type a list below the pictures.</p>
    ${
      !isNewKitchen &&
      store.kitchen.pantry.length > 0 &&
      html`<div><button class="link" data-click="empty-kitchen">Clear the kitchen and nest that are here now</button></div>`
    }
    ${quickAdd()}
    <h3>Or type a list</h3>
    ${addFoodForm('setup-list')}
  `,
];

function setupStep() {
  const isFirst = step === 0;
  const isLast = step === QUESTIONS.length - 1;
  return html`
    <div class="full-screen full-screen--narrow">
      <div class="row">
        ${progressBar(QUESTIONS.length, step)}
        ${previousKitchen && html`<button class="icon-button" data-click="cancel-setup" aria-label="Close setup">×</button>`}
      </div>
      <div class="setup-question stack">${QUESTIONS[step]()}</div>
      <div class="setup-footer">
        <div class="row">
          ${!isFirst && html`<button class="button button--secondary" data-click="previous-question">Back</button>`}
          <button class="button grow" data-click="next-question">${isLast ? 'See tonight’s dinner' : 'Next'}</button>
        </div>
        ${
          isFirst &&
          !previousKitchen &&
          html`<button class="link" data-click="use-sample-kitchen">Just look around with a sample kitchen</button>`
        }
      </div>
    </div>
  `;
}

export function refreshSetup() {
  const { scrollTop } = setup;
  render(setup, setupStep());
  setup.scrollTop = scrollTop;
}

function showStep(index) {
  step = index;
  render(setup, setupStep());
  setup.scrollTop = 0;
}

function openSetup() {
  editHousehold(store.kitchen.household ?? NEW_HOUSEHOLD);
  closeSheet();
  openDialog(setup);
  showStep(0);
}

/** Closes the welcome or the setup for good. */
function finish() {
  store.kitchen.welcomed = true;
  previousKitchen = null;
  isNewKitchen = false;
  closeDialog(setup);
}

function cancelSetup() {
  if (previousKitchen) {
    markUndo(previousKitchen);
    undo();
    store.kitchen.household ??= { ...DEFAULT_HOUSEHOLD };
    applyHousehold();
    fillDinners();
  }
  finish();
  refresh();
}

function completeSetup() {
  const { kitchen } = store;
  const replaced = previousKitchen;
  const { dinner } = kitchen.meals;
  for (const date of weekAhead()) {
    const isKept = !isNewKitchen && plannedRecipe(date, 'dinner') && isHandPicked(date);
    if (!isEatingOut(date) && !isKept) delete dinner[date];
  }
  kitchen.passedOver = [];
  kitchen.pickMode = 'best';
  applyDraft();
  finish();
  if (replaced) markUndo(replaced);
  goTo('tonight');
  refresh({ toTop: true });
  // Changing the page clears the toast, so this one waits for that.
  setTimeout(() => toast(`You are set up${unknownNote()}`, { canUndo: Boolean(replaced) }), 60);
}

/** Opens whatever a person needs to see before the kitchen. */
export function startSetup({ isNew }) {
  const { kitchen } = store;
  isNewKitchen = isNew;
  const isStocked = kitchen.welcomed || kitchen.pantry.length > 0;
  if (!kitchen.household && !isNew && isStocked) previousKitchen = snapshot();
  if (!kitchen.welcomed || !hasAgreed()) {
    render(setup, welcome());
    openDialog(setup);
  } else if (!kitchen.household) {
    openSetup();
  }
}

on('click', {
  'leave-welcome': afterAgreement('setup'),
  'use-sample-kitchen': afterAgreement('sample'),
  agree(data) {
    agree();
    next[data.next]();
  },
  'read-legal': ({ text }) => openSheet(html`<div class="prose">${legalTexts[text]}</div>`),
  'next-question'() {
    if (step < QUESTIONS.length - 1) showStep(step + 1);
    else completeSetup();
  },
  'previous-question': () => showStep(step - 1),
  'cancel-setup': cancelSetup,
  'empty-kitchen'() {
    const { pantry, otherItems, cooked, goal, checkedOff, extras } = emptyKitchen();
    Object.assign(store.kitchen, { pantry, otherItems, cooked, goal, checkedOff, extras });
    refreshSetup();
    toast('Kitchen and nest are empty');
  },
  'start-over'() {
    previousKitchen = snapshot();
    const { familyRecipes, customFoods } = store.kitchen;
    store.kitchen = { ...emptyKitchen(), familyRecipes, customFoods };
    openSetup();
  },
});

on('input', {
  'setup-budget'(_, { value }) {
    store.kitchen.budget = Number(value);
    $('#setup-budget-amount').textContent = dollars(value);
    $('#setup-budget-share').textContent = budgetPerPerson();
  },
});

// Escape closes setup only when there is a kitchen behind it.
setup.addEventListener('cancel', (event) => {
  if (hasAgreed() && (previousKitchen || store.kitchen.household)) cancelSetup();
  else event.preventDefault();
});
