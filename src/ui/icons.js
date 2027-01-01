import { trusted } from '../lib/html.js';

const icon = (paths) => trusted(`<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`);

export const icons = {
  tonight: icon('<path d="M5 11h14a7 7 0 0 1-14 0M3 19h18M9 7q-1-2 0-4M14 7q-1-2 0-4"/>'),
  menu: icon('<path d="M5 4h9a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4z"/><path d="M9 9h5M9 13h5"/>'),
  week: icon('<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/>'),
  shop: icon(
    '<path d="M3 5h3l2 10h10l2-7H7"/><circle cx="9.5" cy="19" r="1.3"/><circle cx="17" cy="19" r="1.3"/>',
  ),
  pantry: icon(
    '<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M5 10h14M9 6v1.5M9 13v3"/>',
  ),
  nest: icon('<path d="M3 13q9 5 18 0-1 8-9 8t-9-8"/><path d="M8 13q0-8 4-9 4 1 4 9"/>'),
  heart: icon(
    '<path d="M12 20S4 15 4 9.5A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 20 9.5C20 15 12 20 12 20z"/>',
  ),
};
