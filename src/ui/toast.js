import { $ } from '../lib/dom.js';

const DURATION = 6000;
const element = $('#toast');
let timeout;

/**
 * A short message at the bottom of the screen.
 *
 * @param {string} message An empty one hides the toast
 * @param {{ canUndo?: boolean }} [options] `canUndo` offers to go back to the last undo point
 */
export function toast(message, { canUndo = false } = {}) {
  clearTimeout(timeout);
  // An open dialog covers everything outside it, so the message goes inside.
  ($('dialog[open]') ?? document.body).append(element);
  element.textContent = message;
  if (!message) return;
  if (canUndo) {
    const button = document.createElement('button');
    button.dataset.click = 'undo';
    button.textContent = 'Undo';
    element.append(button);
  }
  timeout = setTimeout(() => toast(''), DURATION);
}
