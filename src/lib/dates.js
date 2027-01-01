/**
 * Dates are ISO day strings such as "2027-01-31" in the person's own time zone.
 * They sort and compare as text.
 */
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const NO_DATE = 999;

export const isIsoDay = (value) => /^\d{4}-\d\d-\d\d$/.test(value);

/** Noon avoids a shift to the day before or after when clocks change. */
export const parseDay = (day) => new Date(`${day}T12:00`);

const toIsoDay = (date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');

export const addDays = (day, count) => {
  const date = parseDay(day);
  date.setDate(date.getDate() + count);
  return toIsoDay(date);
};

export const today = () => toIsoDay(new Date());
export const daysFromToday = (count) => addDays(today(), count);
export const daysBetween = (from, to) => Math.round((parseDay(to) - parseDay(from)) / MS_PER_DAY);

/** Days until a use-by date. Food without one never runs out of time. */
export const daysLeft = (day) => (day ? daysBetween(today(), day) : NO_DATE);

/** Today and the six days after it. */
export const weekAhead = () => Array.from({ length: 7 }, (_, i) => daysFromToday(i));

export const weekdayName = (day) => parseDay(day).toLocaleDateString('en-US', { weekday: 'long' });
export const weekdayShort = (day) =>
  parseDay(day).toLocaleDateString('en-US', { weekday: 'short' });

/** "Tonight" or "Friday", for dinners. */
export const nightLabel = (day) => (day === today() ? 'Tonight' : weekdayName(day));
/** "Today" or "Friday", for breakfast and lunch. */
export const dayLabel = (day) => (day === today() ? 'Today' : weekdayName(day));
/** "Today" or "Fri", where space is tight. */
export const shortDayLabel = (day) => (day === today() ? 'Today' : weekdayShort(day));

/** Order by use-by date, with undated food last. */
export const byUseBy = (a, b) => (a.useBy || '9').localeCompare(b.useBy || '9');

/** "Tonight" for a dinner, "Today" for the other meals, or else the weekday. */
export const mealDayLabel = (day, meal) => (meal === 'dinner' ? nightLabel(day) : dayLabel(day));

/** "Today", "3 days left" and so on, for a use-by date. */
export function useByLabel(day) {
  const days = daysLeft(day);
  if (days < 0) return 'Past its date';
  if (days === 0) return 'Use today';
  return days === 1 ? '1 day left' : `${days} days left`;
}
