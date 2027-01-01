export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

/** A selector that finds the same control again after its container is rendered anew. */
function selectorFor(element) {
  if (element.id) return `#${CSS.escape(element.id)}`;
  const data = Object.entries(element.dataset);
  const attribute = (name) => name.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`);
  return data.map(([name, value]) => `[data-${attribute(name)}="${CSS.escape(value)}"]`).join('');
}

/**
 * Replaces an element's contents, keeping the keyboard focus and the position of anything
 * marked `data-keep-scroll`.
 */
export function render(element, markup) {
  const active = document.activeElement;
  const focused = active !== element && element.contains(active) ? selectorFor(active) : '';
  const positions = $$('[data-keep-scroll]', element).map(({ id, scrollLeft }) => [id, scrollLeft]);

  element.innerHTML = String(markup);

  for (const [id, scrollLeft] of positions) {
    const scroller = document.getElementById(id);
    if (scroller) scroller.scrollLeft = scrollLeft;
  }
  if (focused) $(focused, element)?.focus({ preventScroll: true });
}

export const dialogs = {
  sheet: $('#sheet'),
  setup: $('#setup'),
  cook: $('#cook'),
};

export const closeDialog = (dialog) => {
  if (dialog.open) dialog.close();
};

export const openDialog = (dialog) => {
  if (!dialog.open) dialog.showModal();
};
