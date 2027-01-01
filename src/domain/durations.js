const DURATION =
  /((?:\d+ )?\d+\/\d+|\d+)(?:\s*[–-]\s*\d+)?\s*(minutes?|mins?|hours?|seconds?)\b(?:\s+(?:and\s+)?(\d+)\s*(minutes?|mins?)\b)?/gi;

const parseCount = (text) =>
  text.split(' ').reduce((sum, part) => {
    const [top, bottom] = part.split('/').map(Number);
    return sum + top / (bottom || 1);
  }, 0);

/** The times a step mentions, such as "1 hour and 30 minutes" or "1 1/2 hours". */
export function durationsIn(step) {
  return [...step.matchAll(DURATION)].map(([, count, unit, extraCount, extraUnit]) => {
    let secondsPerUnit = 60;
    if (/hour/i.test(unit)) secondsPerUnit = 3600;
    else if (/sec/i.test(unit)) secondsPerUnit = 1;
    return {
      seconds: Math.round(parseCount(count) * secondsPerUnit + (extraCount ?? 0) * 60),
      label: [count, unit, extraCount, extraUnit].filter(Boolean).join(' '),
    };
  });
}
