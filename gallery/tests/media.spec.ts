import { renameSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';

import { test } from '@playwright/test';

// Raw capture; gallery/scripts/make-preview.mjs turns it into gallery/dist/media/preview.webp.
const RAW = join(__dirname, '..', 'test-results', 'media') + sep;
// VIEWPORTS.tablet in src/state.ts; importing it pulls in browser-only modules.
const TABLET = { width: 1920, height: 1200 };

test('animated preview of the tablet dashboard', async ({ browser }) => {
    const context = await browser.newContext({ viewport: TABLET, recordVideo: { dir: RAW, size: TABLET } });
    const page = await context.newPage();
    const recordStart = Date.now();
    // Live mode: the ticker moves the values while the clip runs.
    await page.goto('./#/frame/dashboard/dashboard-tablet?theme=dark');
    await page.locator('.vis-widget').first().waitFor({ state: 'attached' });
    await page.waitForLoadState('networkidle');
    // The alerts come from a data point and show last.
    await page.getByText('Kitchen window is open').waitFor();
    await page.waitForTimeout(1500);
    // The clip starts here; make-preview.mjs cuts the loading part off.
    writeFileSync(`${RAW}preview.json`, JSON.stringify({ start: (Date.now() - recordStart) / 1000, duration: 11 }));
    await page.waitForTimeout(1500);
    // Living room dimmer track in the Lights card (from views/dashboard-tablet-home.json, below the 64 px app bar), then the pages of the app bar.
    await page.mouse.move(230, 64 + 268 + 30);
    await page.mouse.down();
    await page.mouse.move(470, 64 + 268 + 30, { steps: 25 });
    await page.mouse.up();
    await page.waitForTimeout(1500);
    for (const name of ['Lights', 'Energy', 'Overview']) {
        await page.getByText(name, { exact: true }).first().click();
        await page.waitForTimeout(2200);
    }
    const video = page.video()!;
    await context.close();
    renameSync(await video.path(), `${RAW}preview.webm`);
});
