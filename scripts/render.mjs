// Makes the files that need a browser: the PDF and the link preview image.
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

export async function renderFiles(dist, pdf) {
  const path = (file) => fileURLToPath(new URL(file, dist));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: 'light' });
    await page.goto(new URL('index.html', dist).href);

    // How long the current role has lasted would go stale in a saved file.
    await page.addStyleTag({ content: '@media print { [data-since] { display: none; } }' });
    const file = await page.pdf({ path: path(pdf), format: 'A4', tagged: true });
    const pages = file.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length;
    if (pages !== 1) {
      throw new Error(`The PDF must be one A4 page, but it has ${pages}. Move detail from "highlights" to "more" in src/resume.json.`);
    }

    // The front of the business card, filling the frame.
    await page.evaluate(() => document.body.replaceChildren(document.querySelector('.face.front')));
    await page.addStyleTag({
      content: `
        body { max-width: none; padding: 0; }
        .front { height: 630px; padding: 80px; border: 0; border-radius: 0; font-size: 40px; }
        .card-name { font-size: 150px; }`,
    });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path('preview.png') });
  } finally {
    await browser.close();
  }
}
