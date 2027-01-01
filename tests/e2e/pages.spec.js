import {
  expect,
  fitsWidth,
  goTo,
  openKitchen,
  openSample,
  readKitchen,
  savedKitchen,
  test,
} from './app.js';

const PAGES = ['tonight', 'menu', 'week', 'shop', 'pantry', 'nest', 'privacy', 'terms', 'credits'];

for (const width of [320, 390, 768, 1200]) {
  test(`every page fits a ${width}px window`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await openSample(page);
    for (const name of PAGES) {
      await goTo(page, name);
      expect(await fitsWidth(page), name).toBe(true);
      await expect(page.locator('body')).not.toContainText(/undefined|NaN|\[object/);
    }
    const brand = await page.locator('.brand').boundingBox();
    const tools = await page.locator('.header-tools').boundingBox();
    expect(brand.x + brand.width).toBeLessThanOrEqual(tools.x);
  });
}

test('pictures load on every page', async ({ page }) => {
  await openSample(page);
  for (const name of ['tonight', 'menu', 'week', 'nest']) {
    await goTo(page, name);
    await expect(page.locator('#view .plate--letter')).toHaveCount(0);
  }
});

test('plans, cooks and logs a dinner', async ({ page }) => {
  await openSample(page);
  const before = await readKitchen(page);
  await page.getByRole('button', { name: 'Start cooking' }).click();
  const cook = page.locator('#cook');
  await expect(cook).toBeVisible();
  const nextStep = cook.getByRole('button', { name: 'Next step' });
  while (await nextStep.count()) await nextStep.click();
  await cook.getByRole('button', { name: 'It’s on the table' }).click();
  await expect(cook.getByRole('button', { name: 'Enjoy dinner' })).toBeVisible();
  const after = await readKitchen(page);
  expect(after.cooked).toHaveLength(before.cooked.length + 1);
  expect(after.pantry.some(({ k }) => k === 'salmon')).toBe(false);
});

test('a cooked meal can be undone', async ({ page }) => {
  await openSample(page);
  const before = await readKitchen(page);
  await page.getByRole('button', { name: 'We already made this' }).click();
  expect((await readKitchen(page)).cooked).toHaveLength(before.cooked.length + 1);
  await page.locator('#toast').getByRole('button', { name: 'Undo' }).click();
  const after = await readKitchen(page);
  expect(after.cooked).toEqual(before.cooked);
  expect(after.pantry).toEqual(before.pantry);
});

test('leaves out what the household avoids', async ({ page }) => {
  for (const allergen of ['milk', 'soy']) {
    await openKitchen(page, {
      ...savedKitchen,
      home: { n: 4, diet: 'any', avoid: [allergen], also: '' },
    });
    await goTo(page, 'menu');
    await page.getByPlaceholder('Dish or ingredient').fill('taco soup');
    await expect(page.locator('#view')).not.toContainText('Taco Soup');
  }
});

test('adds typed food and a family recipe', async ({ page }) => {
  await openSample(page);
  await goTo(page, 'pantry');
  await page.getByPlaceholder('eggs, 2 lb chicken').fill('brocolli, 3 zucchini, dog food');
  await page.getByRole('button', { name: 'Add to pantry' }).click();
  const { pantry, other } = await readKitchen(page);
  expect(pantry.find(({ k }) => k === 'zucchini').q).toBe(3);
  expect(other).toEqual([{ n: 'Dog food' }]);

  await goTo(page, 'menu');
  await page.getByRole('button', { name: 'Add a family recipe' }).click();
  const form = page.locator('#sheet form');
  await form.locator('input').first().fill('Sunday Hash');
  await form.locator('textarea').nth(0).fill('2 lb potatoes\n1 onion\n4 eggs');
  await form.locator('textarea').nth(1).fill('Chop everything.\nFry for 20 minutes.');
  await form.locator('button:not([type="button"])').last().click();
  const { mine } = await readKitchen(page);
  expect(mine[0].n).toBe('Sunday Hash');
  expect(mine[0].i.map(([food]) => food)).toEqual(['potatoes', 'onion', 'eggs']);
});

test('Maya answers from the pantry', async ({ page }) => {
  await openSample(page);
  await page.getByRole('button', { name: 'Ask Maya' }).click();
  const ask = async (question) => {
    await page.getByLabel('Message Maya').fill(question);
    await page.getByLabel('Message Maya').press('Enter');
    return page.locator('#messages > p').last().innerText();
  };
  expect(await ask('How hot should chicken get?')).toContain('165');
  expect(await ask('swap for sour cream')).toMatch(/yogurt/i);
  await ask('Plan an easy breakfast for tomorrow');
  expect((await readKitchen(page)).more.b['2027-01-01']).toBeTruthy();
  await page.locator('#messages [data-click="open-recipe"]').last().click();
  await expect(page.locator('#sheet h2').first()).toBeVisible();
});
