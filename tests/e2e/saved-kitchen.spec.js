import {
  STORAGE_KEY,
  expect,
  goTo,
  openKitchen,
  openSample,
  readKitchen,
  savedKitchen,
  test,
} from './app.js';

const openBackup = async (page) => {
  await page.locator('#household-button').click();
  await page.locator('#sheet [data-click="open-backup"]').click();
};

test('keeps a kitchen saved by the first version', async ({ page }) => {
  await openKitchen(page, savedKitchen);
  for (const name of ['tonight', 'week', 'shop', 'pantry', 'nest']) {
    await goTo(page, name);
    await expect(page.locator('body')).not.toContainText(/undefined|NaN/);
  }
  const { pantry, other, freq, ...rest } = await readKitchen(page);
  expect({ ...savedKitchen, ...rest }).toEqual(savedKitchen);
  expect(pantry).toEqual(expect.arrayContaining(savedKitchen.pantry));
  // Corn was plain text before the catalog had it.
  expect(other).toEqual([{ n: 'Pecans' }]);
  expect(pantry.some(({ k }) => k === 'corn')).toBe(true);
  expect(freq.corn).toBe(1);
});

test('restores a backup after everything was deleted', async ({ page }) => {
  await openKitchen(page, savedKitchen);
  const before = await readKitchen(page);
  await openBackup(page);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save a backup file' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('darsnest-kitchen-2026-12-31.json');
  const file = await download.path();

  await page.getByRole('button', { name: 'Delete everything' }).click();
  await page.getByRole('button', { name: 'Tap again to delete everything' }).click();
  await expect(page.getByRole('button', { name: 'Set up my kitchen' })).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(`${key}-ok`), STORAGE_KEY)).toBeNull();

  await openSample(page);
  await openBackup(page);
  await page.locator('#backup-text').fill('{"nope":1}');
  await page.getByRole('button', { name: 'Bring it back' }).click();
  await expect(page.locator('#backup-error')).toContainText('Nothing was changed');

  await page.locator('#backup-file').setInputFiles(file);
  await expect(page.locator('#toast')).toContainText('Your kitchen is back');
  expect(await readKitchen(page)).toEqual(before);
});

test('a harmful backup stays harmless', async ({ page }) => {
  await openSample(page);
  await openBackup(page);
  const harmful = {
    kitchen: {
      ...savedKitchen,
      budget: '"><img src=x onerror=1>',
      goal: { n: '<img src=x>', a: '"><b>' },
      pantry: [
        { k: 'eggs', q: '<b>1', x: '<b>' },
        { k: 'constructor', q: 1 },
      ],
      plan: { '2026-12-31': 'r_nope' },
      cooked: [{ id: 'r_chili', d: '2026-12-30', g: '<b>' }],
      prep: { wd: '<b>', done: { a: 1 } },
      home: { n: '<b>', avoid: ['<b>'] },
    },
  };
  await page.locator('#backup-text').fill(JSON.stringify(harmful));
  await page.getByRole('button', { name: 'Bring it back' }).click();
  for (const name of ['week', 'nest', 'pantry', 'tonight']) {
    await goTo(page, name);
    await expect(page.locator('#view img[src="x"]')).toHaveCount(0);
    await expect(page.locator('#view')).not.toContainText(/NaN|undefined/);
  }
});

test('sets a kitchen it cannot read aside', async ({ page }) => {
  await openKitchen(page, '{broken').catch(() => {});
  const kept = await page.evaluate((key) => localStorage.getItem(`${key}-unreadable`), STORAGE_KEY);
  expect(kept).toBe('{broken');
});

test('follows a change made in another tab', async ({ page, context }) => {
  await openKitchen(page, savedKitchen);
  const other = await context.newPage();
  await other.goto('/#week');
  await other.locator('#budget').fill('150');
  await goTo(page, 'week');
  await expect(page.locator('#view')).toContainText('$150');
});

test('says so when the browser will not save', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error('full');
    };
  });
  await openSample(page);
  await goTo(page, 'week');
  await goTo(page, 'tonight');
  await expect(page.locator('footer')).toContainText('not saving');
});

test('opens without a connection', async ({ page, context }) => {
  await openSample(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload({ waitUntil: 'networkidle' });
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#view h1')).toBeVisible();
  await context.setOffline(false);
});

test('leaves out allergies typed before, and says which words it cannot check', async ({
  page,
}) => {
  const home = { n: 4, diet: 'any', avoid: [], also: 'dairy, sulfites' };
  await openKitchen(page, {
    ...savedKitchen,
    home,
    plan: { '2026-12-31': 'r_chicken_alfredo' },
    pin: { '2026-12-31': 'r_chicken_alfredo' },
  });
  await expect(page.locator('#view')).toContainText('Has dairy');
  expect((await readKitchen(page)).home).toEqual(home);

  await page.locator('[data-click="open-household"]').click();
  await expect(page.locator('#typed-words')).toContainText('Also leaving out: dairy');
  await expect(page.locator('#typed-words')).toContainText('Not left out: sulfites');

  await page.locator('#also-avoid').fill('shellfish');
  await expect(page.locator('#typed-words')).toContainText('Also leaving out: shellfish');
  await expect(page.locator('#typed-words')).not.toContainText('Not left out');

  await page.locator('#also-avoid').fill('nightshades');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('#toast')).toContainText('cannot check for nightshades');
});
