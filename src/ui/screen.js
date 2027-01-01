/** The page being shown, and everything that is redrawn when the kitchen changes. */
import { $, render } from '../lib/dom.js';
import { html } from '../lib/html.js';
import { capitalize, peopleCount } from '../lib/text.js';
import { removeOrphanedLeftovers } from '../domain/schedule.js';
import { planShopping } from '../domain/shopping.js';
import { household, save, store } from '../state/store.js';
import { icons } from './icons.js';
import { toast } from './toast.js';

const HOME = 'tonight';
const TABS = ['tonight', 'menu', 'week', 'shop', 'pantry', 'nest'];

const main = $('#view');
const navigation = $('#tabs');
const householdButton = $('#household-button');

/** @type {Record<string, () => import('../lib/html.js').Markup>} */
let pages = {};
let currentPage = HOME;

export const isShowing = (page) => currentPage === page;

/** Draws the tab bar. The badge counts what is left on the shopping list. */
export function refreshTabs() {
  const { checkedOff } = store.kitchen;
  const left = planShopping().purchases.filter(({ food }) => !checkedOff[food]).length;
  render(
    navigation,
    html`${TABS.map(
      (tab) => html`<a href="#${tab}" ${tab === currentPage ? 'aria-current=page' : ''}>
        ${icons[tab]}${tab === 'shop' && left > 0 && html`<i>${left}</i>`}${capitalize(tab)}
      </a>`,
    )}`,
  );
}

export function saveKitchen() {
  if (!save()) toast('This browser is not saving your kitchen');
}

/** Saves the kitchen and draws the page again. Call after every change. */
export function refresh({ toTop = false } = {}) {
  removeOrphanedLeftovers();
  saveKitchen();
  const { size } = household();
  $('b', householdButton).textContent = size;
  householdButton.setAttribute('aria-label', `Your household, ${peopleCount(size)}`);
  render(main, pages[currentPage]());
  refreshTabs();
  if (toTop) window.scrollTo(0, 0);
}

/** Opens a page. Going to the page that is already open only scrolls it to the top. */
export function goTo(page) {
  if (window.location.hash.slice(1) === page) refresh({ toTop: true });
  else window.location.hash = page;
}

function route() {
  const page = window.location.hash.slice(1);
  currentPage = Object.hasOwn(pages, page) ? page : HOME;
  toast('');
  refresh({ toTop: true });
  main.classList.remove('is-entering');
  void main.offsetWidth; // Restarts the animation.
  main.classList.add('is-entering');
}

export function startRouting(allPages) {
  pages = allPages;
  window.addEventListener('hashchange', route);
  route();
}
