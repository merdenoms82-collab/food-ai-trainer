import { describe, expect, it } from 'vitest';
import { durationsIn } from '../../src/domain/durations.js';

describe('timers', () => {
  it.each([
    ['Bake 20 minutes.', 1200, '20 minutes'],
    ['Stir for 30 seconds.', 30, '30 seconds'],
    ['Bake 1 hour and 30 minutes.', 5400, '1 hour 30 minutes'],
    ['Simmer 1 1/2 hours.', 5400, '1 1/2 hours'],
    ['Sear 2 1/2 minutes a side.', 150, '2 1/2 minutes'],
    ['Cook 7 to 8 minutes.', 480, '8 minutes'],
    ['Simmer 1/2 hour.', 1800, '1/2 hour'],
  ])('reads "%s"', (step, seconds, label) => {
    expect(durationsIn(step)).toEqual([{ seconds, label }]);
  });

  it('finds every time in a step and none where there is none', () => {
    expect(durationsIn('Fry 3 minutes, flip and fry 2 minutes.')).toHaveLength(2);
    expect(durationsIn('Cut into 1/2-inch pieces.')).toEqual([]);
  });
});
