import { GREETING, SUGGESTED_QUESTIONS, answerQuestion } from '../../domain/assistant.js';
import { recipeById } from '../../domain/catalog.js';
import { $, $$, render } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { store } from '../../state/store.js';
import { recipeCard } from '../components.js';
import { on } from '../events.js';
import { refresh } from '../screen.js';
import { openSheet } from '../sheet.js';

const LONGEST_QUESTION = 200;
const KEPT_EXCHANGES = 10;

/** @type {{ question: string, answer: import('../../domain/assistant.js').Answer }[]} */
let conversation = [];

const mayaSheet = () => html`
  <h2>Ask Chef Maya</h2>
  <div class="messages" id="messages" aria-live="polite">${messages()}</div>
  <div class="chips" id="suggested-questions" role="group" aria-label="Questions Maya knows" data-keep-scroll>
    ${SUGGESTED_QUESTIONS.map(
      (question) =>
        html`<button class="chip" data-click="ask-question" data-question="${question}">${question}</button>`,
    )}
  </div>
  <form class="row" data-submit="ask-question">
    <input class="field" id="question" aria-label="Message Maya" placeholder="A food, a swap or a question"
      maxlength="${LONGEST_QUESTION}" autocomplete="off">
    <button class="button">Ask</button>
  </form>
  <p class="muted small">
    Maya’s answers are written ahead of time and matched to your pantry. Maya is not a person and not
    live AI.
  </p>
`;

function answerMarkup({ text, recipeIds = [] }) {
  const recipes = recipeIds.map(recipeById).filter((recipe) => store.available.includes(recipe));
  return html`
    <p>${text}</p>
    ${
      recipes.length > 0 &&
      html`<div class="card-grid">${recipes.map((recipe) => recipeCard(recipe, 'open-recipe'))}</div>`
    }
  `;
}

const messages = () => html`
  <p>${GREETING}</p>
  ${conversation.map(
    ({ question, answer }) => html`<p class="is-question">${question}</p>${answerMarkup(answer)}`,
  )}
`;

const scrollToLastQuestion = () =>
  $$('#messages .is-question').at(-1)?.scrollIntoView({ block: 'start' });

function ask(text) {
  const question = text.trim().slice(0, LONGEST_QUESTION);
  if (!question) return;
  const answer = answerQuestion(question);
  if (answer.planBreakfast) {
    const { date, recipeId } = answer.planBreakfast;
    store.kitchen.meals.breakfast[date] = recipeId;
    refresh();
  }
  conversation = [...conversation, { question, answer }].slice(-KEPT_EXCHANGES);
  render($('#messages'), messages());
  scrollToLastQuestion();
}

on('click', {
  'open-maya'() {
    openSheet(mayaSheet());
    scrollToLastQuestion();
  },
  'ask-question': ({ question }) => ask(question),
});

on('submit', {
  'ask-question'(_, form) {
    const [input] = form.elements;
    const { value } = input;
    input.value = '';
    ask(value);
  },
});
