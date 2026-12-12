/* Focused responsive acceptance for source-backed research evidence cards. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const url = process.argv[2] || 'http://127.0.0.1:18736/';
  try {
    for (const width of [320, 390, 768, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(url, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => document.querySelector('#simulationStatus').textContent.startsWith('Updated'));
      const baselineWidth = await page.evaluate(() => document.documentElement.scrollWidth);

      for (const id of ['mango', 'guava', 'plum']) {
        await page.locator('#commoditySelect').selectOption(id);
        const titles = {
          mango: 'Green-mature mango respiration',
          guava: 'Paluma guava reported gas-rate summaries',
          plum: 'Norwegian-grown plum respiration ranges',
        };
        await page.getByRole('heading', { name: titles[id], exact: true }).waitFor();
        const layout = await page.locator('#researchEvidenceResults').evaluate(section => {
          const sectionRect = section.getBoundingClientRect();
          const card = section.querySelector('.research-evidence-card');
          const cardRect = card.getBoundingClientRect();
          const tableWrap = section.querySelector('.research-evidence-table');
          return {
            sectionLeft: sectionRect.left,
            sectionRight: sectionRect.right,
            cardLeft: cardRect.left,
            cardRight: cardRect.right,
            sectionClientWidth: section.clientWidth,
            cardScrollWidth: card.scrollWidth,
            documentWidth: document.documentElement.scrollWidth,
            tableClientWidth: tableWrap?.clientWidth ?? null,
            tableScrollWidth: tableWrap?.scrollWidth ?? null,
            tableOverflowX: tableWrap ? getComputedStyle(tableWrap).overflowX : null,
          };
        });
        assert.ok(layout.cardLeft >= layout.sectionLeft - 1, `${id}/${width}: card escapes left edge`);
        assert.ok(layout.cardRight <= layout.sectionRight + 1, `${id}/${width}: card escapes right edge`);
        assert.ok(layout.cardScrollWidth <= layout.sectionClientWidth + 1, `${id}/${width}: card content overflows its container`);
        assert.ok(layout.documentWidth <= baselineWidth + 1, `${id}/${width}: evidence adds page-level horizontal overflow`);
        if (id === 'guava' && width <= 640) {
          assert.equal(layout.tableOverflowX, 'auto');
          assert.ok(layout.tableScrollWidth > layout.tableClientWidth, 'guava evidence table should scroll inside its wrapper');
        }
      }

      assert.deepEqual(errors, [], `browser errors at ${width}px`);
      console.log(`PASS evidence layout at ${width}px (baseline page width ${baselineWidth}px)`);
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
