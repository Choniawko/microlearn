import { expect, test as base, type Page } from '@playwright/test';

/** Każdy test kończy się błędem, jeśli strona zgłosiła wyjątek lub błąd w konsoli. */
export const test = base.extend<{ guard: undefined }>({
  guard: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await use(undefined);
    expect(errors).toEqual([]);
  }, { auto: true }],
});
export { expect };

export const current = (page: Page) => page.locator('section:not([inert]) [data-card]');
export const cardId = async (page: Page) => (await current(page).getAttribute('data-card')) ?? '';

export async function start(page: Page) {
  await page.goto('/');
  await expect(current(page)).toBeVisible();
}

/** Przeciągnięcie palcem przez CDP: sprawdza też przyciąganie i łańcuch przewijania. `dy` musi przekraczać pół ekranu, bo wynik krótszego gestu zależy od jego tempa. */
export async function swipe(page: Page, dy: number) {
  const cdp = await page.context().newCDPSession(page);
  const x = 195;
  const from = dy < 0 ? 540 : 160;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: from }] });
  for (let i = 1; i <= 12; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: from + (dy * i) / 12 }] });
    await page.waitForTimeout(12);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

/** Otwiera konkretną kartę: podmienia zapisaną pozycję strumienia i wczytuje stronę ponownie. */
export async function openCard(page: Page, id: string) {
  await page.evaluate((cardId) => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('microlearn');
    open.onsuccess = () => {
      const tx = open.result.transaction('kv', 'readwrite');
      tx.objectStore('kv').put({ items: [{ uid: `t-${cardId}`, cardId, slot: 'new', reason: 'test' }], index: 0, savedAt: Date.now() }, 'feed');
      tx.oncomplete = () => { open.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }), id);
  await page.reload();
  await expect(current(page)).toHaveAttribute('data-card', id);
}
