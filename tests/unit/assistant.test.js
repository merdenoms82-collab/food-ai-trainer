import { beforeAll, describe, expect, it } from 'vitest';
import { answerQuestion } from '../../src/domain/assistant.js';
import { emptyKitchen, useKitchen } from '../../src/state/store.js';

beforeAll(() => useKitchen(emptyKitchen()));

const LEFT_OUT = /more than 2 hours, or more than 1 hour/;
const SPOILED = /don’t taste it/;
const FREEZING = /can be frozen again/;
const STORAGE = /within 2 hours, eat it within 3 days/;
const DONENESS = /food thermometer/;

describe('food safety questions', () => {
  it.each([
    ['is chicken left out overnight ok', LEFT_OUT],
    ['I left the chili on the stove all night', LEFT_OUT],
    ['can I eat pizza that sat out overnight?', LEFT_OUT],
    ['milk has been out of the fridge for 3 hours', LEFT_OUT],
    ['how long can potato salad sit out', LEFT_OUT],
    ['I forgot the groceries in the car', LEFT_OUT],
    ['my chicken smells funny', SPOILED],
    ['the ham is slimy', SPOILED],
    ['there is mold on my bread, is it ok', SPOILED],
    ['can I refreeze chicken', FREEZING],
    ['can I freeze meatloaf', FREEZING],
    ['how do I thaw chicken', /Thaw meat in the fridge/],
    ['can I still eat ham from last week', STORAGE],
    ['is this turkey safe to eat', STORAGE],
    ['is pink chicken ok', DONENESS],
    ['my burger is still pink', DONENESS],
    ['is undercooked pork bad', DONENESS],
  ])('answers "%s"', (question, expected) => {
    const { text, recipeIds } = answerQuestion(question);
    expect(text).toMatch(expected);
    expect(recipeIds).toBeUndefined();
  });

  it.each([
    'what can I make with ground beef',
    'I am out of milk',
    'we have been out of eggs',
    'something with sour cream',
    'I left out the onion, what can I use instead',
    'chicken and frozen peas',
    'sticky honey chicken',
    'what can I still make without shopping',
    'sweet and sour pork',
  ])('leaves "%s" to the recipes', (question) => {
    expect(answerQuestion(question).text).not.toMatch(
      /2 hours|don’t taste|frozen again|thermometer/,
    );
  });
});
