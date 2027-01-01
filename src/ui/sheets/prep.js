import {
  PREP_GROUPS,
  isDone,
  planPrep,
  prepDate,
  readyPrep,
  setDone,
} from '../../domain/prep-day.js';
import { describeMeals } from '../../domain/schedule.js';
import { planShopping } from '../../domain/shopping.js';
import {
  parseDay,
  shortDayLabel,
  today,
  weekAhead,
  weekdayName,
  weekdayShort,
} from '../../lib/dates.js';
import { html } from '../../lib/html.js';
import { listWords, plural } from '../../lib/text.js';
import { store } from '../../state/store.js';
import { things } from '../components.js';
import { on } from '../events.js';
import { goTo, refresh } from '../screen.js';
import { closeSheet, openSheet, refreshSheet } from '../sheet.js';

const weekdayPicker = (date) => html`
  <div class="weekday-picker" role="group" aria-label="Prep day">
    ${weekAhead().map((day) => {
      const isChosen = store.kitchen.prep.weekday !== null && day === date;
      return html`<button class="chip" data-click="set-prep-day" data-weekday="${parseDay(day).getDay()}"
        aria-pressed="${String(isChosen)}">${weekdayShort(day)}</button>`;
    })}
  </div>
`;

function alreadyPrepped() {
  const ready = readyPrep().filter(({ preparedOn }) => preparedOn < today());
  return (
    ready.length > 0 &&
    html`<section>
      <h3>Already prepped</h3>
      <ul class="list">${ready.map(
        ({ title, goodUntil }) =>
          html`<li><span>${title}<br><span class="small muted">Use by ${weekdayName(goodUntil)}</span></span></li>`,
      )}</ul>
    </section>`
  );
}

const mealsOf = (task) =>
  listWords([...new Set(task.meals.map(({ date, meal }) => `${shortDayLabel(date)} ${meal}`))]);

const taskRow = (task, index) => html`
  <label class="check-row" for="prep-${index}">
    <input type="checkbox" id="prep-${index}" data-change="check-prep" data-task="${task.key}" ${isDone(task) ? 'checked' : ''}>
    <span>
      <b class="check-row__name">${task.title}</b><br>
      <span class="small muted">For ${mealsOf(task)}. ${task.storage}.</span>
    </span>
  </label>
`;

function taskGroup({ id, title, tip }, tasks) {
  const rows = tasks.map((task, index) => task.group === id && taskRow(task, index));
  return (
    rows.some(Boolean) &&
    html`<section class="list"><h3>${title}</h3><p class="muted small">${tip}</p>${rows}</section>`
  );
}

const laterThisWeek = (reminders) =>
  reminders.length > 0 &&
  html`<section>
    <h3>Later in the week</h3>
    <p class="muted small">Tonight reminds you when the day comes, for the things you ticked above.</p>
    <ul class="list">${reminders.map(
      ({ date, text }) => html`<li><span><b>${weekdayName(date)}</b><br>${text}</span></li>`,
    )}</ul>
  </section>`;

function prepList(date, { tasks, reminders, meals }) {
  const day = date === today() ? 'today' : weekdayName(date);
  const finished = tasks.filter(isDone).length;
  const { checkedOff } = store.kitchen;
  const toBuy = planShopping().purchases.filter(({ food }) => !checkedOff[food]).length;
  return html`
    <p>
      <b>${finished ? `${finished} of ${tasks.length} done` : `${things(tasks.length)} to prep ${day}`}</b><br>
      <span class="muted small">
        For ${describeMeals(meals)} after ${day}.
        ${date > today() && `DarsNest plans seven days ahead, so the list grows as ${day} gets closer.`}
      </span>
    </p>
    ${
      toBuy > 0 &&
      html`<p class="note small">
        ${things(toBuy)} ${plural(toBuy, 'is', 'are')} still on the shopping list.
        <button class="link link--inline" data-click="leave-prep" data-page="shop">Shop first</button>
      </p>`
    }
    ${PREP_GROUPS.map((group) => taskGroup(group, tasks))}
    ${laterThisWeek(reminders)}
    <p class="muted small">
      Food comes off your pantry when you cook the meal, not when you prep it. Fridge times follow the
      government’s FoodSafety.gov chart.
    </p>
  `;
}

const nothingToPrep = (date, { meals }) => {
  const day = date === today() ? 'today' : weekdayName(date);
  return html`
    <p>${
      meals.length
        ? `Nothing in the meals after ${day} needs prep.`
        : `No meals are planned after ${day} yet. Plan a few and the list writes itself.`
    }</p>
    <button class="button button--secondary" data-click="leave-prep" data-page="week">See my week</button>
  `;
};

function prepSheet() {
  const date = prepDate();
  const plan = planPrep(date);
  return html`
    <h2>Prep day</h2>
    <p class="muted">
      Do the chopping and mixing once, so cooking is quick all week. Pick your day and it comes back
      every week.
    </p>
    ${weekdayPicker(date)}
    ${alreadyPrepped()}
    ${plan.tasks.length ? prepList(date, plan) : nothingToPrep(date, plan)}
  `;
}

const refreshAll = () => {
  refresh();
  refreshSheet();
};

on('click', {
  'open-prep': () => openSheet(prepSheet),
  'set-prep-day'({ weekday }) {
    store.kitchen.prep.weekday = Number(weekday);
    refreshAll();
  },
  'leave-prep'({ page }) {
    closeSheet();
    goTo(page);
  },
});

on('change', {
  'check-prep'({ task: key }, { checked }) {
    const task = planPrep().tasks.find((entry) => entry.key === key);
    setDone(task, checked);
    refreshAll();
  },
});
