import { expect, goTo, readKitchen, test, fitsWidth } from './app.js';

test('sets up a kitchen and keeps it', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Set up my kitchen' }).click();

  await page.getByRole('button', { name: 'Privacy page' }).click();
  await expect(page.locator('#sheet')).toContainText('Privacy');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page.locator('#setup')).toBeVisible();
  await page.getByRole('button', { name: 'I agree and continue' }).click();

  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Next' }).click();
  await page.locator('#setup-list').fill('eggs, 2 lb chicken, milk, rice, pasta, onion, garlic');
  await page.getByRole('button', { name: 'Add to pantry' }).click();
  await page.getByRole('button', { name: 'See tonight’s dinner' }).click();
  await expect(page.locator('#view h1')).toBeVisible();

  await page.reload();
  await expect(page.locator('#setup')).toBeHidden();
  const { pantry, home } = await readKitchen(page);
  expect(pantry.map(({ k }) => k)).toEqual(
    expect.arrayContaining(['eggs', 'chicken', 'milk', 'rice', 'pasta', 'onion', 'garlic']),
  );
  expect(home.n).toBe(2);
});

test('closes the sample kitchen for a real one', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Look around a sample kitchen first' }).click();
  await page.getByRole('button', { name: 'I agree and continue' }).click();
  await goTo(page, 'nest');
  await expect(page.locator('#view')).toContainText('Weekend at the coast');
});

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15';

for (const [name, userAgent, note] of [
  [
    'Safari on an iPhone',
    `${IPHONE} Version/18.0 Mobile/15E148 Safari/604.1`,
    'Add the icon first',
  ],
  ['another app', `${IPHONE} Mobile/15E148 Instagram 300.0`, 'Open this in Safari'],
]) {
  test.describe(name, () => {
    test.use({ userAgent, viewport: { width: 320, height: 568 } });

    test('explains where the kitchen is kept', async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('#setup')).toContainText(note);
      expect(await fitsWidth(page)).toBe(true);
    });
  });
}
