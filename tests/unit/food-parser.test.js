import { describe, expect, it } from 'vitest';
import { parseFoods } from '../../src/domain/food-parser.js';

const read = (text) =>
  parseFoods(text).map(({ food, quantity, label, name }) =>
    food ? [food, quantity] : (label ?? name),
  );

describe('parseFoods', () => {
  it('reads amounts and units', () => {
    expect(read('2 lb chicken and a gallon of milk')).toEqual([
      ['chicken', 2],
      ['milk', 16],
    ]);
    expect(read('a dozen eggs')).toEqual([['eggs', 12]]);
    expect(read('1/2 lb ground beef')).toEqual([['ground beef', 0.5]]);
  });

  it.each([
    ['brocolli', 'broccoli'],
    ['green peppers', 'bell peppers'],
    ['canned corn', 'corn'],
    ['half and half', 'half and half'],
    ['mac and cheese', 'mac and cheese'],
    ['chiken breasts', 'chicken'],
  ])('knows %s', (typed, food) => {
    expect(parseFoods(typed).map((item) => item.food)).toEqual([food]);
  });

  it.each(['Oat milk', 'Dog food', 'Corn syrup', 'constructor'])('leaves %s as text', (typed) => {
    const items = parseFoods(typed);
    expect(items).toHaveLength(1);
    expect(items[0].food).toBeUndefined();
  });
});
