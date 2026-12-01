import { expect, test } from '@playwright/test';

import index from '../src/generated/widgetIndex.json' with { type: 'json' };

// Same instant as TEST_NOW in src/runtime/runtime.ts (not imported: that module needs a browser), so
// the calendar and the generated histories match the test-mode data.
const TEST_NOW = new Date('2026-01-15T10:00:00+01:00');

const VIEWPORT = { width: 1280, height: 800 };
const MARGIN = 16;

test.use({ viewport: VIEWPORT });
// The first tests of each worker wait for the cold server and the widget chunks.
test.describe.configure({ timeout: 60_000 });

for (const { name, module } of index) {
    for (const theme of ['light', 'dark'] as const) {
        for (const style of ['material3', 'legacy'] as const) {
            test(`${module} ${theme} ${style}`, async ({ page }) => {
                // Not setFixedTime: a frozen Date.now holds every chart animation at its first frame.
                await page.clock.install({ time: TEST_NOW });
                await page.emulateMedia({ reducedMotion: 'reduce' });
                await page.goto(`./#/frame/widget/${encodeURIComponent(name)}?theme=${theme}&style=${style}&test=1`);
                await page.locator('.vis-widget').first().waitFor({ state: 'attached' });
                await page.waitForLoadState('networkidle');
                await page.evaluate(() => document.fonts.ready);
                await page.clock.runFor(3000);
                // The grip sticks out of the stage by half its size; a change to it must not touch every image.
                await page.addStyleTag({ content: '.g-resize-grip { display: none; }' });
                // The stage, or the group when a companion widget shares the frame, plus a margin: floating
                // field labels and shadows reach outside the stage box.
                const box = (await page.locator('.g-frame-body > *').boundingBox())!;
                const x = Math.max(0, box.x - MARGIN);
                const y = Math.max(0, box.y - MARGIN);
                const clip = { x, y, width: Math.min(VIEWPORT.width, box.x + box.width + MARGIN) - x, height: Math.min(VIEWPORT.height, box.y + box.height + MARGIN) - y };
                await expect(page).toHaveScreenshot(`${module}-${theme}-${style}.png`, { clip });
            });
        }
    }
}
