const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ENTITIES[char]);

/** Markup that is safe to insert as is. */
export class Markup {
  constructor(text) {
    this.text = text;
  }

  toString() {
    return this.text;
  }
}

const toText = (value) => {
  if (value === null || value === undefined || value === false) return '';
  if (Array.isArray(value)) return value.map(toText).join('');
  return value instanceof Markup ? value.text : escapeHtml(value);
};

/**
 * Template tag that escapes every interpolated value unless it is markup itself.
 * Arrays are joined, and null, undefined and false render nothing.
 */
export const html = (strings, ...values) =>
  new Markup(strings.reduce((text, part, i) => text + toText(values[i - 1]) + part));

/** Marks a trusted constant, such as an inline icon, as markup. Never pass user input here. */
export const trusted = (text) => new Markup(text);

/** Joins fragments the way they are read aloud: "a, b and c". */
export const joinMarkup = (items) =>
  html`${items.map((item, i) => [i === 0 ? '' : i === items.length - 1 ? ' and ' : ', ', item])}`;
