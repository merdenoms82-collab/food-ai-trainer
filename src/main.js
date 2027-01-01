import './styles/index.css';
import { parseFoods } from './domain/food-parser.js';
import { fillDinners, planDinners } from './domain/planner.js';
import { OPEN } from './domain/schedule.js';
import { today, weekAhead } from './lib/dates.js';
import { isFramed } from './lib/device.js';
import { $, dialogs, closeDialog } from './lib/dom.js';
import { round2 } from './lib/text.js';
import {
  addToPantry,
  emptyKitchen,
  forgetLastSave,
  isNewerVersion,
  load,
  store,
  undo,
  useKitchen,
} from './state/store.js';
import { letterPlate } from './ui/components.js';
import { resumeTimers } from './ui/cooking/cook-mode.js';
import { on, startListening } from './ui/events.js';
import { legalPages } from './ui/pages/legal.js';
import { menuPage } from './ui/pages/menu.js';
import { nestPage } from './ui/pages/nest.js';
import { pantryPage } from './ui/pages/pantry.js';
import { shopPage } from './ui/pages/shop.js';
import { tonightPage } from './ui/pages/tonight.js';
import { weekPage } from './ui/pages/week.js';
import { refresh, startRouting } from './ui/screen.js';
import { startSetup } from './ui/setup.js';
import { refreshSheet } from './ui/sheet.js';
import './ui/sheets/backup.js';
import './ui/sheets/choose-meal.js';
import './ui/sheets/family-recipe.js';
import './ui/sheets/log-meal.js';
import './ui/sheets/maya.js';
import './ui/sheets/prep.js';
import { toast } from './ui/toast.js';

const pages = {
  tonight: tonightPage,
  menu: menuPage,
  week: weekPage,
  shop: shopPage,
  pantry: pantryPage,
  nest: nestPage,
  ...legalPages,
};

const isDialogOpen = () => $('dialog[open]') !== null;

on('click', {
  undo() {
    undo();
    toast('');
    closeDialog(dialogs.setup);
    closeDialog(dialogs.cook);
    refresh();
    refreshSheet();
  },
});

/** Food kept as plain text moves into the pantry once a recipe uses it. */
function recognizeOtherItems() {
  const { kitchen } = store;
  kitchen.otherItems = kitchen.otherItems.filter((name) => {
    const items = parseFoods(name, { correct: false });
    const isRecognized = items.length > 0 && items.every(({ food }) => food);
    if (!isRecognized) return true;
    for (const { food, quantity, useBy } of items) addToPantry(food, round2(quantity), useBy);
    return false;
  });
}

/** Plans the dinners of a kitchen that was just opened. */
function planOnOpening({ isNew }) {
  const { meals } = store.kitchen;
  if (isNew) meals.dinner = Object.fromEntries(weekAhead().map((date) => [date, OPEN]));
  else if (Object.keys(meals.dinner).length) fillDinners();
  else meals.dinner = planDinners();
}

/** Takes over what another tab saved, once nothing here is being edited. */
function followOtherTabs() {
  let isOutdated = false;
  const catchUp = () => {
    const isTyping = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName);
    if (!isOutdated || isDialogOpen() || isTyping) return;
    isOutdated = false;
    const kitchen = load();
    if (!kitchen) return;
    useKitchen(kitchen);
    forgetLastSave();
    refresh();
  };
  window.addEventListener('storage', (event) => {
    if (!isNewerVersion(event)) return;
    isOutdated = true;
    catchUp();
  });
  for (const type of ['pointerdown', 'focusout', 'visibilitychange']) {
    document.addEventListener(type, catchUp, true);
  }
}

/** Moves on to the new day when the app is left open overnight. */
function followTheDate() {
  let date = today();
  const update = () => {
    if (document.visibilityState !== 'visible' || date === today() || isDialogOpen()) return;
    date = today();
    useKitchen(store.kitchen);
    fillDinners();
    refresh({ toTop: true });
  };
  document.addEventListener('visibilitychange', update);
  setInterval(update, 60_000);
}

/** A photo that does not load is replaced by the dish's first letter. */
function replaceMissingPhotos() {
  const replace = ({ target }) => {
    if (target.dataset?.initial) target.outerHTML = String(letterPlate(target.dataset.initial));
  };
  // Errors on images do not bubble, so they are caught on the way down.
  document.addEventListener('error', replace, true);
}

function start() {
  const saved = load();
  const isNew = saved === null;
  useKitchen(saved ?? emptyKitchen());
  recognizeOtherItems();
  planOnOpening({ isNew });

  replaceMissingPhotos();
  startListening();
  startRouting(pages);
  resumeTimers();
  followOtherTabs();
  followTheDate();
  startSetup({ isNew });

  // Keeps a copy of the app on the device, so it opens without a connection.
  if (import.meta.env.PROD && 'serviceWorker' in navigator && !isFramed) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }
}

start();
