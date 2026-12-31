import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { duration } from '../src/duration.js';

const background = (page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

// 320px is the WCAG 2.2 reflow width (1280px at 400% zoom).
for (const width of [320, 390, 768, 1440]) {
  for (const colorScheme of ['light', 'dark']) {
    test(`no accessibility issues or sideways scroll: ${width}px ${colorScheme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.goto('./');
      await expect(page.getByRole('group', { name: 'Theme' })).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
  }
}

test('chosen theme overrides the system and survives a reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.goto('./');
  const light = await background(page);
  await page.getByRole('radio', { name: 'Dark' }).check();
  const dark = await background(page);
  expect(dark).not.toBe(light);

  await page.reload();
  expect(await background(page)).toBe(dark);
  await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await page.getByRole('radio', { name: 'System' }).check();
  expect(await background(page)).toBe(light);
});

test('keyboard: skip link comes first, arrows change the theme', async ({ page }) => {
  await page.goto('./');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeInViewport();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('radio', { name: 'System' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Light' })).toBeChecked();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the resume is readable and the inert theme picker is hidden', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByRole('heading', { name: 'Experience' })).toBeVisible();
    await expect(page.getByRole('article').first()).toBeVisible();
    await expect(page.getByText('Theme')).toBeHidden();
  });
});

test('durations', () => {
  expect(duration('2020-07', '2021-10')).toBe('1 year 3 months');
  expect(duration('2019-01', '2021-01')).toBe('2 years');
  expect(duration('2026-01', null, new Date(2026, 1, 15))).toBe('1 month');
});
