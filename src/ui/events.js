/**
 * One listener per event type for the whole page. Markup names its handler in a data
 * attribute, such as `data-click="open-recipe"`, and modules register handlers by name.
 */
const handlers = { click: {}, submit: {}, input: {}, change: {} };

/**
 * @param {'click'|'submit'|'input'|'change'} type
 * @param {Record<string, (data: DOMStringMap, element: HTMLElement) => void>} named
 */
export const on = (type, named) => Object.assign(handlers[type], named);

export function startListening() {
  for (const [type, named] of Object.entries(handlers)) {
    document.addEventListener(type, (event) => {
      const element = event.target.closest?.(`[data-${type}]`);
      if (!element) return;
      if (type === 'submit') event.preventDefault();
      named[element.dataset[type]]?.(element.dataset, element);
    });
  }
}
