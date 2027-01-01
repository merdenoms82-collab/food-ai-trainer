import { recipeById } from '../../domain/catalog.js';
import { countedDinners, totalSaved } from '../../domain/savings.js';
import { leftoversOf } from '../../domain/schedule.js';
import { daysBetween, parseDay, today } from '../../lib/dates.js';
import { html } from '../../lib/html.js';
import { countOf, dollars } from '../../lib/text.js';
import { markUndo, returnToPantry, store } from '../../state/store.js';
import { isFood } from '../../domain/catalog.js';
import { plate, selectOptions } from '../components.js';
import { on } from '../events.js';
import { nestPicture } from '../nest-picture.js';
import { refresh } from '../screen.js';
import { closeSheet, openSheet } from '../sheet.js';
import { toast } from '../toast.js';
import { goalMeter } from './tonight.js';

const DAYS_PER_WEEK = 7;

/** Weeks until the goal at the pace so far, counted over at least one week. */
function weeksToGoal(saved) {
  const { cooked, goal } = store.kitchen;
  if (!saved || !cooked.length) return 0;
  const firstDate = cooked.map(({ date }) => date).sort()[0];
  const days = Math.max(DAYS_PER_WEEK, daysBetween(firstDate, today()) + 1);
  return Math.ceil((goal.amount - saved) / ((saved / days) * DAYS_PER_WEEK));
}

function progress(saved) {
  const { goal } = store.kitchen;
  if (saved >= goal.amount) return html`<p>That is your ${goal.name}. Pick the next goal.</p>`;
  const weeks = weeksToGoal(saved);
  return html`
    <p>
      ${dollars(goal.amount - saved)} to go for <b>${goal.name}</b>.
      ${weeks > 0 && `At this pace you are there in about ${countOf(weeks, 'week')}.`}
    </p>
  `;
}

const longDate = (date) =>
  parseDay(date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

const cookedMeal = (counted) => (entry) => {
  const { name } = recipeById(entry.recipeId);
  return html`
    <li>
      <span class="thumbnail">${plate(recipeById(entry.recipeId))}</span>
      <span>
        <b>${entry.leftovers && 'Leftovers: '}${name}</b><br>
        <span class="muted small">${longDate(entry.date)}${entry.meal !== 'extra' && `, ${entry.meal}`}</span>
      </span>
      <span class="list__aside">
        ${counted.has(entry) && html`<b class="positive">+${dollars(Math.max(0, entry.saved))}</b>`}
        <button class="link small" data-click="remove-cooked" data-index="${store.kitchen.cooked.indexOf(entry)}"
          aria-label="Remove ${name}">Remove</button>
      </span>
    </li>
  `;
};

export function nestPage() {
  const { cooked, goal, takeout } = store.kitchen;
  const saved = totalSaved();
  const newestFirst = [...cooked].sort((a, b) => b.date.localeCompare(a.date));
  return html`
    <div class="page container">
      ${
        cooked.length
          ? html`<h1 class="visually-hidden">Your nest</h1>`
          : html`<div>
              <h1>Your nest is empty</h1>
              <p class="muted page__intro">Cook a meal and the first egg lands here.</p>
            </div>`
      }
      <div class="columns columns--centered">
        <div class="nest-frame">${nestPicture()}</div>
        <div class="stack">
          <p>Kept by skipping takeout, estimated</p>
          <b class="figure positive">${dollars(saved)}</b>
          ${goalMeter(saved, goal.amount)}
          ${progress(saved)}
          <p class="muted small">
            ${
              takeout.nights
                ? html`Counts ${countOf(takeout.nights, 'dinner')} a week as takeout you skipped, at
                    ${dollars(takeout.price)} a person, minus what the food cost.`
                : 'You said you never order takeout, so nothing is counted.'
            }
            <button class="link link--inline" data-click="edit-takeout">Change this</button>
          </p>
          <div><button class="button button--secondary" data-click="edit-goal">Change goal</button></div>
        </div>
      </div>
      <section>
        <h2>Every egg is a meal you cooked</h2>
        <ul class="list">${newestFirst.map(cookedMeal(countedDinners()))}</ul>
      </section>
      <p class="muted small">
        Most home cooking replaces other home cooking, so only the dinners that stood in for takeout
        count toward the money.
      </p>
    </div>
  `;
}

const goalForm = ({ name, amount }) => html`
  <h2>What are you saving for?</h2>
  <form class="stack" data-submit="save-goal">
    <label for="goal-name">Goal
      <input class="field" id="goal-name" maxlength="40" value="${name}" required>
    </label>
    <label for="goal-amount">Amount in dollars
      <input class="field" id="goal-amount" type="number" inputmode="numeric" min="10" max="100000"
        value="${amount}" required>
    </label>
    <button class="button">Save goal</button>
  </form>
`;

const TAKEOUT_NIGHTS = [0, 1, 2, 3, 4, 5, 6, 7];

const takeoutForm = ({ nights, price }) => html`
  <h2>Before DarsNest, how often was dinner takeout?</h2>
  <form class="stack" data-submit="save-takeout">
    <label for="takeout-nights">Nights a week
      <select class="field" id="takeout-nights">${selectOptions(
        TAKEOUT_NIGHTS.map((count) => [count, count === 0 ? 'Never' : String(count)]),
        nights,
      )}</select>
    </label>
    <label for="takeout-price">Usual cost for one person, in dollars
      <input class="field" id="takeout-price" type="number" inputmode="numeric" min="1" max="100"
        value="${price}" required>
    </label>
    <p class="muted small">
      The number of nights changes the whole total. A new price counts from the next dinner on.
    </p>
    <button class="button">Save</button>
  </form>
`;

on('click', {
  'edit-takeout': () => openSheet(takeoutForm(store.kitchen.takeout)),
  'edit-goal': () => openSheet(goalForm(store.kitchen.goal)),
  'remove-cooked'({ index }) {
    const { kitchen } = store;
    markUndo();
    const [entry] = kitchen.cooked.splice(index, 1);
    const { recipeId, date, meal, leftovers, used = [] } = entry;
    if (meal === 'dinner' && date === today()) {
      kitchen.meals.dinner[date] ??= leftovers ? leftoversOf(recipeId) : recipeId;
    }
    for (const item of used.filter(({ food }) => isFood(food)))
      returnToPantry(kitchen.pantry, item);
    refresh();
    const outcome = used.length ? ', food is back in your pantry' : '';
    toast(`${recipeById(recipeId).name} removed${outcome}`, { canUndo: true });
  },
});

on('submit', {
  'save-takeout'(_, form) {
    const [nights, price] = form.elements;
    store.kitchen.takeout = { nights: Number(nights.value), price: Number(price.value) };
    closeSheet();
    refresh();
  },
  'save-goal'(_, form) {
    const [name, amount] = form.elements;
    store.kitchen.goal = { name: name.value.trim(), amount: Number(amount.value) };
    closeSheet();
    refresh();
  },
});
