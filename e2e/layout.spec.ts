import { current, expect, openCard, start, test } from './helpers';

/** Najtrudniejsze układy: po jednym z każdej rodziny kart. */
const CARDS = ['c-rc-sim', 'p-transformer-sim', 'c-star-delta', 'c-thevenin', 'i-id-mcb', 'p-slip-problem', 'g-hum'];

for (const theme of ['light', 'dark'] as const) {
  test(`karty mieszczą się na szerokość (${theme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await start(page);
    for (const id of CARDS) {
      await openCard(page, id);
      const over = await current(page).locator('.card-scroll').evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(over, id).toBeLessThanOrEqual(0);
      const small = await current(page).getByRole('button').evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height < 40).map((e) => e.textContent));
      expect(small, `małe cele dotykowe na ${id}`).toEqual([]);
    }
  });
}

test('widoki nie przewijają się w bok', async ({ page }) => {
  await start(page);
  for (const view of ['mapa', 'postep', 'biblioteka']) {
    await page.goto(`/#/${view}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), view).toBeLessThanOrEqual(0);
  }
});
