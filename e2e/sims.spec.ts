import { current, expect, openCard, start, test } from './helpers';

test('suwak zmienia wynik symulacji', async ({ page }) => {
  await start(page);
  await openCard(page, 'g-loss-sim');
  const losses = current(page).getByText(/wysłanej mocy/);
  const before = await losses.textContent();
  await current(page).getByRole('button', { name: '15 kV' }).click();
  await expect(losses).not.toHaveText(before ?? '');
  await current(page).getByRole('slider', { name: /Moc/ }).focus();
  const at15 = await losses.textContent();
  await page.keyboard.press('ArrowRight');
  await expect(losses).not.toHaveText(at15 ?? '');
});

test('animację można zatrzymać i przesuwać krokowo', async ({ page }) => {
  await start(page);
  await openCard(page, 'c-sine-sim');
  const tip = current(page).locator('[data-sim=sine] svg circle').last();
  await current(page).getByRole('button', { name: 'Zatrzymaj animację' }).click();
  const still = await tip.getAttribute('cy');
  await page.waitForTimeout(300);
  expect(await tip.getAttribute('cy')).toBe(still);
  await current(page).getByRole('button', { name: 'Przesuń animację o krok' }).click();
  await expect(tip).not.toHaveAttribute('cy', still ?? '');
});

test('przy ograniczonym ruchu nic nie rusza się samo', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page);
  await openCard(page, 'c-sine-sim');
  await expect(current(page).getByRole('button', { name: 'Uruchom animację' })).toBeVisible();
  const tip = current(page).locator('[data-sim=sine] svg circle').last();
  const still = await tip.getAttribute('cy');
  await page.waitForTimeout(300);
  expect(await tip.getAttribute('cy')).toBe(still);
});

test('przeciążona maszyna synchroniczna wypada z synchronizmu i daje się przywrócić', async ({ page }) => {
  await start(page);
  await openCard(page, 'p-sync-sim');
  await current(page).getByRole('slider', { name: /Obciążenie/ }).press('End');
  await expect(current(page).getByText('Wirnik wypadł z synchronizmu')).toBeVisible({ timeout: 15_000 });
  await current(page).getByRole('button', { name: 'Zsynchronizuj ponownie' }).click();
  await expect(current(page).getByText('Wirnik wypadł z synchronizmu')).toBeHidden();
});
