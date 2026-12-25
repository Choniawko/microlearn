import { cardId, current, expect, openCard, start, swipe, test } from './helpers';

test('treść jest od razu, bez rejestracji i pytań', async ({ page }) => {
  await start(page);
  await expect(current(page).getByRole('heading')).toBeVisible();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});

test('gest przewija dokładnie jedną kartę, a powrót przywraca poprzednią', async ({ page }) => {
  await start(page);
  await openCard(page, 'g-hum');
  const first = await cardId(page);
  await swipe(page, -280);
  await expect.poll(() => cardId(page)).not.toBe(first);
  await expect.poll(() => page.getByTestId('feed').evaluate((el) => el.scrollTop / el.clientHeight)).toBe(1);
  await swipe(page, 280);
  // Długa karta najpierw oddaje własne przewinięcie.
  await page.waitForTimeout(700);
  if ((await cardId(page)) !== first) await swipe(page, 280);
  await expect.poll(() => cardId(page)).toBe(first);
});

test('strumień się nie kończy i nie powtarza kart w krótkim odstępie', async ({ page }) => {
  await start(page);
  const seen = [await cardId(page)];
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('ArrowDown');
    const last = seen.at(-1) ?? '';
    await expect.poll(() => cardId(page)).not.toBe(last);
    // Płynne przewijanie musi się skończyć, zanim pójdzie następny krok.
    await expect.poll(() => page.getByTestId('feed').evaluate((el) => Math.abs((el.scrollTop / el.clientHeight) % 1))).toBeLessThan(0.01);
    seen.push(await cardId(page));
  }
  for (let i = 0; i < seen.length; i++) expect(seen.slice(i + 1, i + 6)).not.toContain(seen[i]);
});

test('zmiana energii zostawia bieżącą kartę, zmienia następne i przeżywa odświeżenie', async ({ page }) => {
  await start(page);
  const before = await cardId(page);
  await page.getByRole('button', { name: 'Wysoka energia' }).click();
  await expect(page.getByRole('button', { name: 'Wysoka energia' })).toHaveAttribute('aria-pressed', 'true');
  expect(await cardId(page)).toBe(before);
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => cardId(page)).not.toBe(before);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Wysoka energia' })).toHaveAttribute('aria-pressed', 'true');
});

test('odpowiedź na pytanie zapisuje się i planuje powtórkę', async ({ page }) => {
  await start(page);
  await openCard(page, 'i-id-mcb');
  await current(page).getByRole('button', { name: /Charakterystyka B/ }).click();
  await expect(current(page).getByText('Zgadza się')).toBeVisible();
  await page.goto('/#/postep');
  await expect(page.getByTestId('view-progress').getByText('w trakcie').first()).toBeVisible();
  await page.goto('/#/biblioteka');
  await page.getByRole('button', { name: 'Zaplanowane' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Co oznacza napis' })).toBeVisible();
});

test('zadanie przyjmuje przecinek dziesiętny i pokazuje rozwiązanie', async ({ page }) => {
  await start(page);
  await openCard(page, 'p-slip-problem');
  await current(page).getByLabel('Odpowiedź').fill('4,0');
  await current(page).getByRole('button', { name: 'Sprawdź' }).click();
  await expect(current(page).getByText(/Zgadza się: 4,0/)).toBeVisible();
});

test('zapisana karta i pozycja w strumieniu przeżywają zamknięcie aplikacji', async ({ page, context }) => {
  await start(page);
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => page.getByTestId('feed').evaluate((el) => el.scrollTop > 0 && el.scrollTop % el.clientHeight === 0)).toBe(true);
  const id = await cardId(page);
  await current(page).getByRole('button', { name: 'Zapisz' }).click();
  await expect(current(page).getByRole('button', { name: 'Zapisz' })).toHaveAttribute('aria-pressed', 'true');
  await page.close();
  const again = await context.newPage();
  await again.goto('/');
  await expect(current(again)).toHaveAttribute('data-card', id);
  await expect(current(again).getByRole('button', { name: 'Zapisz' })).toHaveAttribute('aria-pressed', 'true');
});

test('zgłoszona karta znika ze strumienia i czeka w bibliotece', async ({ page }) => {
  await start(page);
  await openCard(page, 'i-rcd');
  await current(page).getByRole('button', { name: 'Więcej' }).click();
  await page.getByLabel('Opis błędu').fill('Sprawdzić podpis');
  await page.getByRole('button', { name: 'Zgłoś', exact: true }).click();
  await page.goto('/#/biblioteka');
  await page.getByRole('button', { name: 'Zgłoszone' }).click();
  await expect(page.getByText('Sprawdzić podpis')).toBeVisible();
});

test('wyjaśnienie nie zdradza odpowiedzi przed próbą', async ({ page }) => {
  await start(page);
  await openCard(page, 'i-id-mcb');
  await current(page).getByRole('button', { name: 'Wyjaśnij' }).click();
  await expect(page.getByText('Wyjaśnienie pojawi się po Twojej odpowiedzi.')).toBeVisible();
});
