export const capitalize = (text) => text[0].toUpperCase() + text.slice(1);

/** "a, b and c" */
export const listWords = (items) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

export const plural = (count, one, many = `${one}s`) => (count === 1 ? one : many);
export const countOf = (count, one, many) => `${count} ${plural(count, one, many)}`;
export const peopleCount = (count) => countOf(count, 'person', 'people');

/** Rounds away floating point noise. */
export const round2 = (value) => Math.round(value * 100) / 100;

export const dollarsAndCents = (amount) => `$${Number(amount).toFixed(2)}`;

/** Estimates are shown in whole dollars, so they do not look more exact than they are. */
export const dollars = (amount) => `$${Math.round(amount)}`;
export const costLabel = (amount) => (amount < 0.5 ? 'under $1' : dollars(amount));
export const aboutDollars = (amount) => (amount < 0.5 ? 'under $1' : `about ${dollars(amount)}`);
