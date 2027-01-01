/**
 * Who runs the site. The public build fails until all three are filled in,
 * because the privacy page and the terms need them.
 */
export const OWNER = { name: '', email: '', effectiveDate: '' };

/** Raise this when the terms change in an important way. Everyone is then asked to agree again. */
export const TERMS_VERSION = '1';

/** Kitchens are saved under this key. Changing it would lose them. */
export const STORAGE_KEY = 'darsnest-kitchen-1';

/** The day recipe ratings were last checked, for recipes that do not carry their own date. */
export const RATINGS_CHECKED = 'December 29, 2026';

/** One dinner a week in place of takeout, at a low guess for a plate. The household can change both. */
export const DEFAULT_TAKEOUT = { nights: 1, price: 10 };

export const MAX_HOUSEHOLD = 12;
export const DEFAULT_HOUSEHOLD = { size: 4, diet: 'any', avoid: [], alsoAvoid: '' };
