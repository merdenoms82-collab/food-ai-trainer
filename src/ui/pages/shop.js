import { foodTitle, foods, packLabel, recipeById } from '../../domain/catalog.js';
import { parseFoods } from '../../domain/food-parser.js';
import { describeMeals, plansMoreThanDinners, upcomingMeals } from '../../domain/schedule.js';
import { planShopping } from '../../domain/shopping.js';
import {
  buyStaple,
  haveExtra,
  haveStaple,
  stapleCost,
  staplesToCheck,
} from '../../domain/staples.js';
import { isFramed, isPhone } from '../../lib/device.js';
import { $ } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { aboutDollars, countOf, dollarsAndCents, round2 } from '../../lib/text.js';
import { addToPantry, markUndo, store } from '../../state/store.js';
import { conflictNote, things } from '../components.js';
import { on } from '../events.js';
import { refresh } from '../screen.js';
import { openSheet } from '../sheet.js';
import { toast } from '../toast.js';

const AISLES = ['Produce', 'Meat', 'Dairy', 'Bakery', 'Frozen', 'Cupboard'];

/** What a typed shopping item adds to the pantry. Staples are only remembered as being at home. */
const pantryItemsIn = ({ name, staple }) =>
  staple ? [] : parseFoods(name).filter(({ food }) => food && !foods[food].staple);

function purchaseRow({ food, packs, cost, recipeIds }) {
  const id = `buy-${food.replaceAll(' ', '-')}`;
  const uses = [...new Set(recipeIds)];
  const isShared = uses.length > 1;
  const use = isShared
    ? `Shared by ${uses.length} ${plansMoreThanDinners() ? 'meals' : 'dinners'}`
    : recipeById(uses[0]).name;
  return html`
    <label class="check-row" for="${id}">
      <input type="checkbox" id="${id}" data-change="check-purchase" data-food="${food}"
        ${store.kitchen.checkedOff[food] ? 'checked' : ''}>
      <span>
        <b class="check-row__name">${foodTitle(food)}</b> <span class="muted">${packLabel(food, packs)}</span><br>
        <span class="small ${isShared ? 'positive' : 'muted'}">${use}</span>
      </span>
      <b class="check-row__price">${dollarsAndCents(cost)}</b>
    </label>
  `;
}

function extraRow(extra, index) {
  let note = 'Not a food DarsNest tracks';
  if (extra.staple) note = 'Kitchen staple';
  else if (pantryItemsIn(extra).length) note = 'Goes in your pantry';
  return html`
    <div class="check-row">
      <input type="checkbox" id="extra-${index}" data-change="check-extra" data-index="${index}"
        ${extra.checked ? 'checked' : ''}>
      <label for="extra-${index}">
        <b class="check-row__name">${extra.name}</b><br><span class="small muted">${note}</span>
      </label>
      ${extra.staple && html`<b class="check-row__price">${dollarsAndCents(stapleCost(extra))}</b>`}
      <button class="link" data-click="remove-extra" data-index="${index}" aria-label="Remove ${extra.name}">Remove</button>
    </div>
  `;
}

const staplesForWeek = () => staplesToCheck(upcomingMeals().map(({ recipe }) => recipe));

function nothingToBuy() {
  const count = staplesForWeek().length;
  return count ? `Just ${countOf(count, 'staple')} to check` : 'Nothing to buy';
}

/** Staples the week needs that nobody has said are at home. */
function staplesSection() {
  const staples = staplesForWeek();
  if (!staples.length) return '';
  const most = staples.reduce((sum, { price }) => sum + price, 0);
  return html`
    <section class="panel">
      <h2>Do you have these?</h2>
      <p>
        Your week also uses ${countOf(staples.length, 'staple')}, not counted in the total. Tap what
        you are out of and it goes on the list.
      </p>
      <div class="chips chips--wrap">${staples.map(
        ({ key, name }) =>
          html`<button class="chip" data-click="buy-staple" data-staple="${key}" aria-label="I am out of ${name}">${name}</button>`,
      )}</div>
      <div><button class="button button--secondary" data-click="have-all-staples">I have the rest</button></div>
      <p class="muted small">DarsNest remembers, so it will not ask again. All of them new would be ${aboutDollars(most)}.</p>
    </section>
  `;
}

const aisleSection = (title, rows) => rows.length > 0 && html`<h3>${title}</h3>${rows}`;

export function shopPage() {
  const { purchases, cost: foodCost } = planShopping();
  const { extras, checkedOff } = store.kitchen;
  const cost = extras.reduce((sum, extra) => sum + stapleCost(extra), foodCost);
  const checked =
    purchases.filter(({ food }) => checkedOff[food]).length +
    extras.filter((extra) => extra.checked).length;
  const total = purchases.length + extras.length;
  const coverage = plansMoreThanDinners() ? 'every meal' : 'every dinner';
  return html`
    <div class="page container">
      <div>
        <h1>${total ? `${things(total)}, ${aboutDollars(cost)}` : nothingToBuy()}</h1>
        <p class="muted page__intro">${
          total
            ? `For ${describeMeals(upcomingMeals()) || 'your week'}. Anything you already have is left out.`
            : `Your pantry covers ${coverage} in the plan.`
        }</p>
      </div>
      ${conflictNote()}
      ${
        total > 0 &&
        html`<div><button class="button button--secondary" data-click="send-list">Send the list</button></div>`
      }
      <div class="list">
        ${AISLES.map((aisle) =>
          aisleSection(
            aisle,
            purchases.filter(({ food }) => foods[food].aisle === aisle).map(purchaseRow),
          ),
        )}
        ${aisleSection('Also', extras.map(extraRow))}
      </div>
      ${staplesSection()}
      <form class="row" data-submit="add-extra">
        <input class="field" id="extra-name" aria-label="Add something else"
          placeholder="Add something else" autocomplete="off">
        <button class="button button--secondary">Add</button>
      </form>
      <div class="row row--wrap">
        <button class="button" data-click="put-away" ${checked ? '' : 'disabled'}>
          ${checked ? `Put ${checked} away` : 'Tick what you bought'}
        </button>
      </div>
      <p class="muted small">
        Tick what you bought and put it away. Food goes into your pantry with a use-by estimate.
      </p>
    </div>
  `;
}

/** The list by aisle, leaving out what is already ticked. */
function listAsText() {
  const { checkedOff, extras } = store.kitchen;
  const purchases = planShopping().purchases.filter(({ food }) => !checkedOff[food]);
  const sections = AISLES.map((aisle) => [
    aisle,
    purchases
      .filter(({ food }) => foods[food].aisle === aisle)
      .map(({ food, packs }) => `${foodTitle(food)}, ${packLabel(food, packs)}`),
  ]);
  sections.push(['Also', extras.filter(({ checked }) => !checked).map(({ name }) => name)]);
  return sections
    .filter(([, lines]) => lines.length)
    .map(([title, lines]) => [title.toUpperCase(), ...lines].join('\n'))
    .join('\n\n');
}

const canShare = () => isPhone && !isFramed && Boolean(navigator.share);

on('click', {
  'put-away'() {
    const { kitchen } = store;
    markUndo();
    const bought = planShopping().purchases.filter(({ food }) => kitchen.checkedOff[food]);
    for (const { food, packs } of bought) addToPantry(food, packs * foods[food].packSize);
    const extras = kitchen.extras.filter(({ checked }) => checked);
    for (const { name, staple } of extras) {
      if (staple) haveExtra(staple);
      for (const { food } of parseFoods(name)) if (food && foods[food].staple) haveStaple(food);
    }
    for (const { food, quantity, useBy } of extras.flatMap(pantryItemsIn)) {
      addToPantry(food, round2(quantity), useBy);
    }
    kitchen.extras = kitchen.extras.filter(({ checked }) => !checked);
    kitchen.checkedOff = {};
    refresh({ toTop: true });
    toast(`${bought.length + extras.length} put away`, { canUndo: true });
  },
  'buy-staple'({ staple: key }) {
    markUndo();
    const staple = staplesForWeek().find((entry) => entry.key === key);
    buyStaple(staple);
    refresh();
    toast(`${staple.name} is on your list`, { canUndo: true });
  },
  'have-all-staples'() {
    markUndo();
    for (const { key } of staplesForWeek()) haveStaple(key);
    refresh();
    toast('DarsNest will remember those', { canUndo: true });
  },
  'remove-extra'({ index }) {
    markUndo();
    const [{ name }] = store.kitchen.extras.splice(index, 1);
    refresh();
    toast(`${name} removed`, { canUndo: true });
  },
  async 'send-list'() {
    const text = listAsText();
    if (!text) {
      toast('Everything is ticked');
      return;
    }
    if (canShare()) {
      try {
        await navigator.share({ title: 'Shopping list', text });
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      toast('List copied. Paste it in a message');
    } catch {
      // Without clipboard access, the list is shown ready to copy by hand.
      openSheet(html`
        <h2>Your list</h2>
        <textarea class="field" id="list-text" rows="12" readonly>${text}</textarea>
      `);
      $('#list-text').select();
    }
  },
});

on('change', {
  'check-purchase'({ food }, { checked }) {
    store.kitchen.checkedOff[food] = checked;
    refresh();
  },
  'check-extra'({ index }, { checked }) {
    store.kitchen.extras[index].checked = checked;
    refresh();
  },
});

on('submit', {
  'add-extra'(_, form) {
    const name = form.elements[0].value.trim();
    if (!name) return;
    store.kitchen.extras.push({ name: name.slice(0, 60) });
    refresh();
    $('#extra-name').focus();
  },
});
