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
  await page.getByRole('button', { name: 'Add food' }).click();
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

test('asks for missing staples once', async ({ page }) => {
  await openSample(page);
  await goTo(page, 'shop');
  const panel = page.locator('section', { hasText: 'Do you have these?' });
  const chips = panel.locator('.chip');
  const before = await chips.count();
  expect(before).toBeGreaterThan(2);
  await chips.first().click();
  expect((await readKitchen(page)).extra.some(({ k }) => k)).toBe(true);
  await expect(chips).toHaveCount(before - 1);
  await panel.getByRole('button', { name: 'I have the rest' }).click();
  await expect(panel).toBeHidden();
  await page.reload();
  await expect(panel).toBeHidden();
});

test('catches up after days away', async ({ page }) => {
  await openKitchen(page, {
    ...savedKitchen,
    plan: { '2026-12-26': 'r_chili', '2026-12-28': 'r_penne_arrabbiata' },
    last: null,
    pantry: [
      { k: 'milk', q: 1, x: '2026-12-29' },
      { k: 'rice', q: 2, x: null },
    ],
  });
  await page.getByRole('button', { name: 'None of these' }).click();
  await page.getByRole('button', { name: 'Used up or thrown out' }).click();
  await expect(page.locator('#view')).not.toContainText(/Did you make these|Past its date/);
  expect((await readKitchen(page)).pantry.map(({ k }) => k)).not.toContain('milk');
  await page.reload();
  await expect(page.locator('#view')).not.toContainText('Did you make these');
});

test('counts takeout the way the household says', async ({ page }) => {
  await openSample(page);
  await goTo(page, 'nest');
  await page.getByRole('button', { name: 'Change this' }).click();
  await page.getByLabel('Nights a week').selectOption('3');
  await page.getByLabel('Usual cost for one person').fill('14');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('#view')).toContainText('3 dinners a week');
  expect((await readKitchen(page)).out).toEqual({ n: 3, p: 14 });
});

test('shows more of the menu on request', async ({ page }) => {
  await openSample(page);
  await goTo(page, 'menu');
  const dishes = page.locator('.menu-item');
  await expect(dishes).toHaveCount(24);
  await page.getByRole('button', { name: 'Show 24 more' }).click();
  await expect(dishes).toHaveCount(48);
  await page.getByPlaceholder('Dish or ingredient').fill('salmon');
  expect(await dishes.count()).toBeLessThanOrEqual(24);
  await expect(dishes.first()).toContainText(/salmon/i);
});

test('finds a food in the pantry', async ({ page }) => {
  await openSample(page);
  await goTo(page, 'pantry');
  await page.getByPlaceholder('Find a food').fill('chicken');
  await expect(page.locator('#pantry-items li')).toHaveCount(2);
  await page.getByRole('button', { name: 'More chicken', exact: true }).click();
  await expect(page.locator('#pantry-items li')).toHaveCount(2);
  const { pantry } = await readKitchen(page);
  expect(pantry.find(({ k }) => k === 'chicken').q).toBeGreaterThan(1.5);
});

test('copies the list by aisle without what is ticked', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openSample(page);
  await goTo(page, 'shop');
  const first = page.locator('#view input[type="checkbox"]').first();
  const ticked = await first.getAttribute('data-food');
  await first.check();
  await page.getByRole('button', { name: 'Send the list' }).click();
  await expect(page.locator('#toast')).toContainText('List copied');
  const list = await page.evaluate(() => navigator.clipboard.readText());
  expect(list).toMatch(/^PRODUCE\n/);
  expect(list.toLowerCase()).not.toContain(`\n${ticked},`);
});
