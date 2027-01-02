import { readFile } from 'node:fs/promises';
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
      await expect(page.getByRole('switch', { name: 'Dark theme' })).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
  }
}

test('chosen theme overrides the system and survives a reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.goto('./');
  const toggle = page.getByRole('switch', { name: 'Dark theme' });
  await expect(toggle).not.toBeChecked();
  const light = await background(page);
  await toggle.check();
  const dark = await background(page);
  expect(dark).not.toBe(light);

  await page.reload();
  expect(await background(page)).toBe(dark);
  await expect(toggle).toBeChecked();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('theme follows the system until changed, and again once switched back', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('./');
  const toggle = page.getByRole('switch', { name: 'Dark theme' });
  await expect(toggle).toBeChecked();
  const dark = await background(page);
  await toggle.uncheck();
  expect(await background(page)).not.toBe(dark);
  await toggle.check();
  expect(await background(page)).toBe(dark);

  await page.emulateMedia({ colorScheme: 'light' });
  await expect(toggle).not.toBeChecked();
  expect(await background(page)).not.toBe(dark);
});

test('theme colours fade together, but not when printing', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
  await page.goto('./');
  const light = await background(page);
  // Pausing partway makes the in-between colours safe to read.
  const midway = await page.evaluate(() => {
    document.querySelector('.theme input').click();
    const fades = document.getAnimations().filter(({ transitionProperty }) => transitionProperty?.startsWith('--'));
    for (const fade of fades) {
      fade.pause();
      fade.currentTime = 250;
    }
    const style = (selector) => getComputedStyle(document.querySelector(selector));
    const colours = { background: style('body').backgroundColor, link: style('.links a').color, accent: style('.headline').color };
    for (const fade of fades) fade.finish();
    return colours;
  });
  const dark = await background(page);
  expect(dark).not.toBe(light);
  expect([light, dark]).not.toContain(midway.background);
  expect(midway.link).toBe(midway.accent);

  await page.emulateMedia({ media: 'print' });
  expect(await background(page)).toBe('rgb(255, 255, 255)');
});

test('keyboard: skip link comes first, space changes the theme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('./');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeInViewport();
  await page.keyboard.press('Tab');
  const toggle = page.getByRole('switch', { name: 'Dark theme' });
  await expect(toggle).toBeFocused();
  await page.keyboard.press('Space');
  await expect(toggle).toBeChecked();
});

for (const width of [320, 1440]) {
  for (const colorScheme of ['light', 'dark']) {
    test(`business card flips and closes: ${width}px ${colorScheme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.goto('./');
      const open = page.getByRole('button', { name: 'View as business card' });
      const card = page.getByRole('dialog', { name: 'Business card' });
      const front = card.getByText('Tristan Hessell');
      const back = card.getByRole('listitem').filter({ hasText: 'Brazilian jiu-jitsu coach' });
      const check = async () => {
        expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
        expect(await card.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
      };

      await open.click();
      await expect(front).toBeInViewport();
      await expect(card.getByText('Lead AI Product Consultant')).toBeVisible();
      await expect(card.locator('.back')).toHaveJSProperty('inert', true);
      const heights = await card.locator('.face').evaluateAll((els) => els.map((el) => el.offsetHeight));
      expect(heights[0]).toBe(heights[1]);
      await check();

      await page.keyboard.press('Enter');
      await expect(back).toBeInViewport();
      await expect(card.locator('.front')).toHaveJSProperty('inert', true);
      await expect(card.locator('.back')).toHaveJSProperty('inert', false);
      await expect(card.getByRole('link', { name: 'LinkedIn' })).toBeVisible();
      await card.getByRole('link', { name: 'LinkedIn' }).click({ trial: true });
      await expect(card.getByRole('button', { name: 'Flip', pressed: true })).toBeFocused();
      await check();

      await page.keyboard.press('Escape');
      await expect(card).toBeHidden();
      await expect(open).toBeFocused();

      await open.click();
      await expect(card.getByRole('button', { name: 'Flip', pressed: false })).toBeVisible();
      await card.getByRole('button', { name: 'Close' }).click();
      await expect(card).toBeHidden();
    });
  }
}

test('the page only scrolls while no dialog is open', async ({ page }) => {
  await page.goto('./');
  const open = page.getByRole('button', { name: 'View as business card' });
  const card = page.getByRole('dialog', { name: 'Business card' });
  const scrollY = () => page.evaluate(() => window.scrollY);
  await page.mouse.move(5, 300);
  await page.mouse.wheel(0, 100);
  await expect.poll(scrollY).toBe(100);

  await open.click();
  await expect(card).toBeVisible();
  const before = await scrollY();
  await page.mouse.move(5, 300); // Over the backdrop
  await page.mouse.wheel(0, 300);
  await page.keyboard.press('PageDown');
  await page.waitForTimeout(300); // Long enough for a scroll to have shown up
  expect(await scrollY()).toBe(before);

  await page.keyboard.press('Escape');
  await expect(card).toBeHidden();
  expect(await scrollY()).toBe(before);
  await page.mouse.wheel(0, 300);
  await expect.poll(scrollY).toBe(before + 300);
});

test.describe('on a touchscreen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } });
  test('swiping sideways flips the business card', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: 'View as business card' }).tap();
    const card = page.getByRole('dialog', { name: 'Business card' });
    const flipped = (pressed) => expect(card.getByRole('button', { name: 'Flip', pressed })).toBeVisible();
    const turn = () => card.evaluate((el) => el.style.getPropertyValue('--turn'));
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const swipe = async (dx, dy) => {
      const box = await card.locator('.card').boundingBox();
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      await touch('touchStart', { x, y });
      for (let i = 1; i <= 5; i++) await touch('touchMove', { x: x + (dx * i) / 5, y: y + (dy * i) / 5 });
      await touch('touchEnd');
    };

    await flipped(false);
    await swipe(-120, 10);
    await flipped(true);
    await expect(card.locator('.front')).toHaveJSProperty('inert', true);
    await expect(card.locator('.back')).toHaveJSProperty('inert', false);
    expect(await turn()).toBe('-180deg');

    // Carries on round in the direction of the swipe
    await swipe(-120, 0);
    await flipped(false);
    expect(await turn()).toBe('-360deg');
    await swipe(120, 0);
    await flipped(true);
    expect(await turn()).toBe('-180deg');

    // Too short, or a scroll
    await swipe(20, 0);
    await swipe(60, 80);
    expect(await turn()).toBe('-180deg');

    // The button still works, and reopening starts at the front
    await card.getByRole('button', { name: 'Flip' }).tap();
    await flipped(false);
    await swipe(120, 0);
    await flipped(true);
    await card.getByRole('button', { name: 'Close' }).tap();
    await page.getByRole('button', { name: 'View as business card' }).tap();
    await flipped(false);
  });
});

for (const width of [320, 1440]) {
  for (const colorScheme of ['light', 'dark']) {
    test(`earlier belts expand and collapse: ${width}px ${colorScheme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.goto('./');
      const toggle = page.getByText('Earlier belts');
      const earlier = page.locator('.earlier-belts').getByRole('listitem');
      await expect(page.getByText('Black belt', { exact: true })).toBeVisible();
      await expect(earlier).toHaveCount(0);

      await toggle.click();
      await expect(earlier).toContainText([
        /Brown belt\s*Jun 2021\s*Training Grounds, Sydney, NSW/, /Purple belt\s*Sep 2014\s*Legion 13, Perth, WA/,
        /Blue belt\s*Nov 2011\s*Legion 13, Perth, WA/, /White belt\s*Jun 2010\s*Legion 13, Perth, WA/,
      ]);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

      // Paper only gets the current belt, even with the list open
      await page.emulateMedia({ media: 'print' });
      await expect(page.getByText('Black belt', { exact: true })).toBeVisible();
      await expect(earlier).toHaveCount(0);

      await page.emulateMedia({ media: 'screen' });
      await expect(earlier).toHaveCount(4);
      await toggle.click();
      await expect(earlier).toHaveCount(0);
    });
  }
}

for (const width of [320, 1440]) {
  for (const colorScheme of ['light', 'dark']) {
    test(`earlier roles expand on the web and stay off paper: ${width}px ${colorScheme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.goto('./');
      const intern = page.getByRole('heading', { name: 'Research Intern' });
      await expect(intern).toBeHidden();
      await page.getByText('Earlier roles, 2013 to 2016').click();
      await expect(intern).toBeVisible();
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

      await page.emulateMedia({ media: 'print' });
      await expect(intern).toBeHidden();
    });
  }
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the resume is readable and the inert controls are hidden', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByRole('heading', { name: 'Experience' })).toBeVisible();
    await expect(page.getByRole('article').first()).toBeVisible();
    await expect(page.locator('.theme')).toBeHidden();
    await expect(page.getByText('View as business card')).toBeHidden();
  });
});

test('the photo spot is at the top of the page and stays off paper', async ({ page }) => {
  await page.goto('./');
  const photo = page.getByRole('banner').locator('.photo');
  const name = page.getByRole('heading', { level: 1 });
  for (const width of [320, 704, 800, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const spot = await photo.boundingBox();
    const heading = await name.boundingBox();
    expect(spot.width).toBeCloseTo(spot.height, 0);
    if (width < 800) expect(spot.y + spot.height).toBeLessThanOrEqual(heading.y);
    else expect(spot.x).toBeGreaterThanOrEqual(heading.x + heading.width);
  }
  await page.emulateMedia({ media: 'print' });
  await expect(photo).toBeHidden();
});

test('every logo loads', async ({ page }) => {
  await page.goto('./');
  const widths = await page.locator('.logo').evaluateAll((imgs) =>
    Promise.all(imgs.map((img) => img.decode().then(() => img.naturalWidth))));
  expect(widths.length).toBeGreaterThan(0);
  expect(widths.every((width) => width > 0)).toBe(true);
});

test('on a phone, each company name sits beside its logo', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('./');
  const companies = page.locator('.company:visible:has(> .logo:not(.wide))');
  expect(await companies.count()).toBeGreaterThan(0);
  for (const company of await companies.all()) {
    const logo = await company.locator('.logo').boundingBox();
    const name = await company.getByRole('heading').boundingBox();
    expect(name.x).toBeGreaterThanOrEqual(logo.x + logo.width);
    expect(name.y + name.height / 2).toBeCloseTo(logo.y + logo.height / 2, 0);
  }
});

test('link previews point at a real image of the stated size', async ({ page, request }) => {
  await page.goto('./');
  const og = (name) => page.locator(`meta[property="og:${name}"]`).getAttribute('content');
  const site = await og('url');
  const image = await og('image');
  expect(image.startsWith(site)).toBe(true);
  const response = await request.get(`./${image.slice(site.length)}`);
  expect(response.headers()['content-type']).toBe('image/png');
  // A PNG stores its width and height at bytes 16 and 20.
  const png = await response.body();
  expect(String(png.readUInt32BE(16))).toBe(await og('image:width'));
  expect(String(png.readUInt32BE(20))).toBe(await og('image:height'));
});

test('structured data describes the person, without the email address', async ({ page }) => {
  await page.goto('./');
  const text = await page.locator('script[type="application/ld+json"]').textContent();
  const { '@type': type, mainEntity: person } = JSON.parse(text);
  expect(type).toBe('ProfilePage');
  expect(person).toMatchObject({
    '@type': 'Person',
    name: 'Tristan Hessell',
    jobTitle: 'Lead AI Product Consultant',
    worksFor: { name: 'ofcourse AI' },
    alumniOf: [{ name: 'Curtin University' }],
  });
  expect(person.sameAs).toContain('https://www.linkedin.com/in/tristan-hessell/');
  expect(text).not.toContain('@gmail.com');
  expect(text).not.toMatch(/to-do/i);
});

test('the PDF downloads', async ({ page }) => {
  await page.goto('./');
  const downloading = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download PDF' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('tristan-hessell-resume.pdf');
  expect((await readFile(await download.path())).subarray(0, 5).toString()).toBe('%PDF-');
});

test('profile links are icons on screen and show their address on paper', async ({ page }) => {
  await page.goto('./');
  const links = [
    ['Email', 'mailto:tristan.hessell@gmail.com', 'tristan.hessell@gmail.com'],
    ['LinkedIn', 'https://www.linkedin.com/in/tristan-hessell/', 'linkedin.com/in/tristan-hessell'],
    ['GitHub', 'https://github.com/tristanhessell', 'github.com/tristanhessell'],
    ['Website', 'https://tristanhessell.github.io/', 'tristanhessell.github.io'],
  ];
  for (const [name, url, address] of links) {
    const link = page.getByRole('banner').getByRole('link', { name, exact: true });
    await expect(link).toHaveAttribute('href', url);
    const { width, height } = await link.boundingBox();
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
    await expect(page.getByText(address)).toBeHidden();
  }
  await page.emulateMedia({ media: 'print' });
  for (const [, , address] of links) await expect(page.getByText(address)).toBeVisible();
});

test('a promotion shows as one entry with the total time', async ({ page }) => {
  await page.goto('./');
  const smokeball = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Smokeball' }) });
  await expect(smokeball.getByRole('heading', { level: 4 }))
    .toHaveAccessibleName('Software Engineer promoted to Senior Software Engineer');
  await expect(smokeball.locator('.when')).toContainText(/Jul 2016\D*Jul 2020\s*4 years 1 month/);
});

test('the current job shows no length', async ({ page }) => {
  await page.goto('./');
  const current = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'ofcourse AI' }) });
  await expect(current.locator('.when')).toContainText('Present');
  await expect(current.locator('.length')).toHaveCount(0);
});

test('a promotion stacks on phones and stays on one line on wide screens and paper', async ({ page }) => {
  await page.goto('./');
  const roles = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Alteryx' }) }).locator('.role');
  const boxes = () => Promise.all([roles.first().boundingBox(), roles.last().boundingBox()]);

  await page.setViewportSize({ width: 390, height: 800 });
  let [earlier, latest] = await boxes();
  expect(latest.y).toBeGreaterThanOrEqual(earlier.y + earlier.height);
  expect(latest.x).toBe(earlier.x);

  await page.setViewportSize({ width: 1000, height: 800 });
  for (const media of ['screen', 'print']) {
    await page.emulateMedia({ media });
    [earlier, latest] = await boxes();
    expect(latest.y).toBe(earlier.y);
  }
});

test('every belt is the same size, with its date beside its name', async ({ page }) => {
  await page.goto('./');
  const current = page.locator('.current-belt');
  await expect(current).toContainText(/Black belt\s*Dec 2023\s*Training Grounds, Sydney, NSW/);
  await page.getByText('Earlier belts').click();
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const sizes = await page.locator('.belts .belt').evaluateAll((all) => all.map((b) => `${b.offsetWidth}x${b.offsetHeight}`));
    expect(sizes).toHaveLength(5);
    expect(new Set(sizes).size).toBe(1);
    const name = await current.locator('.belt-name').boundingBox();
    const date = await current.locator('.when').boundingBox();
    expect(date.x).toBeGreaterThan(name.x + name.width);
    expect(date.y).toBeLessThan(name.y + name.height);
  }
  await page.emulateMedia({ media: 'print' });
  await expect(current.getByText('Training Grounds')).toBeHidden();
});

test('the last updated time shows on the page and on paper', async ({ page }) => {
  await page.goto('./');
  const updated = page.getByRole('contentinfo').getByText(/^Last updated \d{1,2} \w+ \d{4}.*\d:\d\d/);
  await expect(updated).toBeVisible();
  const built = Date.parse(await updated.locator('time').getAttribute('datetime'));
  expect(Math.abs(Date.now() - built)).toBeLessThan(60 * 60 * 1000);
  await page.emulateMedia({ media: 'print' });
  await expect(updated).toBeVisible();
});

test('paper gets a selection', async ({ page }) => {
  await page.goto('./');
  const tableTennis = page.getByRole('heading', { name: 'Table tennis' });
  await expect(page.getByRole('heading', { name: 'Experience', exact: true })).toBeVisible();
  await expect(tableTennis).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('heading', { name: 'Selected Experience', exact: true })).toBeVisible();
  await expect(tableTennis).toBeHidden();
  await expect(page.getByRole('heading', { name: 'IR', exact: true })).toBeHidden();
});

test('durations', () => {
  // As shown on LinkedIn
  expect(duration('2019-01', '2020-07')).toBe('1 year 7 months');
  expect(duration('2016-07', '2019-01')).toBe('2 years 7 months');
  expect(duration('2015-02', '2016-07')).toBe('1 year 6 months');
  expect(duration('2014-02', '2014-11')).toBe('10 months');
  expect(duration('2013-12', '2014-02')).toBe('3 months');

  expect(duration('2019-01', '2020-12')).toBe('2 years');
  expect(duration('2026-01', '2026-01')).toBe('1 month');
});

test('styles and scripts change address with their content', async ({ page }) => {
  const requested = [];
  page.on('request', (request) => requested.push(request.url()));
  await page.goto('./', { waitUntil: 'networkidle' });
  for (const file of ['styles.css', 'main.js']) {
    const urls = requested.filter((url) => url.includes(`/${file}`));
    expect(urls).toHaveLength(1);
    expect(urls[0]).toMatch(/\?v=[0-9a-f]{10}$/);
  }
});

test('contact icons stay small without the stylesheet', async ({ page }) => {
  await page.route('**/styles.css*', (route) => route.abort());
  await page.goto('./');
  for (const icon of await page.locator('.links svg').all()) {
    expect((await icon.boundingBox()).width).toBe(28);
  }
});
