import { readFileSync } from 'node:fs';
import { test as base, expect } from '@playwright/test';

export const STORAGE_KEY = 'darsnest-kitchen-1';
export const NOW = new Date('2026-12-31T16:00:00');

/** Written by the first version on the live site, with a few more things filled in. */
export const savedKitchen = JSON.parse(
  readFileSync(new URL('../fixtures/saved-kitchen.json', import.meta.url), 'utf8'),
);

/** Fails a test on any script error, console error or request to another site. */
export const test = base.extend({
  page: async ({ page, baseURL }, use) => {
    const problems = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on(
      'console',
      (message) =>
        message.type() === 'error' && problems.push(`${message.text()} ${message.location().url}`),
    );
    page.on('request', (request) => {
      const { origin, protocol } = new URL(request.url());
      if (protocol.startsWith('http') && origin !== baseURL) problems.push(request.url());
    });
    await page.clock.install({ time: NOW });
    await use(page);
    expect(problems).toEqual([]);
  },
});

export async function openSample(page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Look around a sample kitchen first' }).click();
  await page.getByRole('button', { name: 'I agree and continue' }).click();
  await expect(page.locator('#setup')).toBeHidden();
}

/** Opens the app the way it opens for someone who saved this kitchen before. */
export async function openKitchen(page, kitchen) {
  await page.goto('/');
  await page.evaluate(
    ([key, contents]) => {
      localStorage.setItem(key, contents);
      localStorage.setItem(`${key}-ok`, '1');
    },
    [STORAGE_KEY, typeof kitchen === 'string' ? kitchen : JSON.stringify(kitchen)],
  );
  await page.reload();
  await expect(page.locator('#view')).not.toBeEmpty();
}

export const readKitchen = (page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);

export async function goTo(page, name) {
  await page.evaluate((hash) => (location.hash = hash), name);
  await expect(page.locator('#view')).not.toBeEmpty();
}

export const fitsWidth = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

export { expect };
