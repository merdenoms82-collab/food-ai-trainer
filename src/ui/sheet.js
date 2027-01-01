/** The panel that slides over a page. One is open at a time. */
import { closeDialog, dialogs, openDialog, render } from '../lib/dom.js';
import { html } from '../lib/html.js';
import { on } from './events.js';

const { sheet } = dialogs;

/** Renders the open sheet again, or undefined when its contents never change. */
let renderContents;

const frame = (contents) => html`
  <button class="icon-button sheet__close" data-click="close-sheet" aria-label="Close">×</button>
  <div class="stack">${contents}</div>
`;

/**
 * @param {import('../lib/html.js').Markup | (() => import('../lib/html.js').Markup | null)} contents
 *   Pass a function when the sheet has to follow changes to the kitchen. It returns null once
 *   there is nothing left to show.
 */
export function openSheet(contents) {
  renderContents = typeof contents === 'function' ? contents : undefined;
  render(sheet, frame(renderContents ? renderContents() : contents));
  openDialog(sheet);
  sheet.scrollTop = 0;
}

export const closeSheet = () => closeDialog(sheet);

/** Updates the open sheet without moving it. */
export function refreshSheet() {
  if (!sheet.open) return;
  const contents = renderContents?.();
  if (!contents) {
    closeSheet();
    return;
  }
  const { scrollTop } = sheet;
  render(sheet, frame(contents));
  sheet.scrollTop = scrollTop;
}

on('click', { 'close-sheet': closeSheet });
// A click on the sheet itself, rather than on its contents, is a click on the backdrop.
sheet.addEventListener('click', (event) => {
  if (event.target === sheet) closeSheet();
});
