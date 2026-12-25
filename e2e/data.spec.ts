import { readFile } from 'node:fs/promises';
import { cardId, current, expect, openCard, start, test } from './helpers';

test('eksport i import przenoszą postęp na czyste urządzenie', async ({ page, browser }) => {
  await start(page);
  await openCard(page, 'i-rcd');
  await current(page).getByRole('button', { name: 'Zapisz' }).click();
  await page.goto('/#/biblioteka');
  await page.getByRole('button', { name: 'Ustawienia' }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Eksportuj dane' }).click()]);
  const json = await readFile(await download.path());

  const other = await browser.newContext({ baseURL: 'http://localhost:4174' });
  const fresh = await other.newPage();
  await fresh.goto('/#/biblioteka');
  await fresh.getByRole('button', { name: 'Ustawienia' }).click();
  await fresh.getByTestId('import').setInputFiles({ name: 'kopia.json', mimeType: 'application/json', buffer: json });
  await expect(fresh.getByText(/Zaimportowano/)).toBeVisible();
  await fresh.getByRole('button', { name: 'Karty', exact: true }).click();
  await expect(fresh.getByTestId('view-library').getByText('RCD liczy, czy wszystko wróciło')).toBeVisible();
  await other.close();
});

test('uszkodzony plik nie psuje danych', async ({ page }) => {
  await page.goto('/#/biblioteka');
  await page.getByRole('button', { name: 'Ustawienia' }).click();
  await page.getByTestId('import').setInputFiles({ name: 'zla.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
  await expect(page.getByRole('alert')).toBeVisible();
});

test('notatki bez AI stają się kartami dopiero po zatwierdzeniu', async ({ page }) => {
  await page.goto('/#/biblioteka');
  await page.getByRole('button', { name: 'Materiały' }).click();
  await page.getByLabel('Tytuł').fill('Notatki');
  await page.getByLabel('Tekst').fill('Impedancja pętli zwarcia to suma impedancji transformatora, przewodu fazowego i przewodu ochronnego na drodze prądu zwarciowego. Wyłącznik mocy jest to łącznik zdolny do przerywania prądów zwarciowych w chronionym obwodzie.');
  await page.getByRole('button', { name: 'Dodaj i utwórz karty' }).click();
  const review = page.getByTestId('review-card').first();
  await expect(review).toBeVisible();
  await expect(review.getByText('Notatki, s. 1')).toBeVisible();
  await review.getByRole('button', { name: 'Zatwierdź' }).click();
  await expect(page.getByText(/zatwierdzone karty: 1/)).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Materiały' }).click();
  await expect(page.getByText(/zatwierdzone karty: 1/)).toBeVisible();
});

test('plik PDF przechodzi przez import i zachowuje numer strony', async ({ page }) => {
  await page.goto('/#/biblioteka');
  await page.getByRole('button', { name: 'Materiały' }).click();
  await page.locator('input[type=file]').setInputFiles({ name: 'skrypt.pdf', mimeType: 'application/pdf', buffer: pdf([
    'Pierwsza strona zawiera tylko wstep do calego skryptu.',
    'Stycznik to lacznik sterowany elektromagnesem, przeznaczony do czestych laczen.',
  ]) });
  await expect(page.getByTestId('review-card').first().getByText('skrypt, s. 2')).toBeVisible({ timeout: 15_000 });
});

test('po pierwszym uruchomieniu aplikacja działa bez sieci', async ({ page, context }) => {
  await start(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(async () => {
    const keys = await caches.keys();
    const counts = await Promise.all(keys.map(async (k) => (await (await caches.open(k)).keys()).length));
    return counts.reduce((a, b) => a + b, 0);
  })).toBeGreaterThan(30);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(current(page)).toBeVisible();
  const id = await cardId(page);
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => cardId(page)).not.toBe(id);
  await page.goto('/#/mapa');
  await expect(page.getByRole('heading', { name: 'Mapa wiedzy' })).toBeVisible();
});

/** Najmniejszy poprawny PDF: jedna linia tekstu na stronę. */
function pdf(pages: string[]): Buffer {
  const n = pages.length;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${n} /Kids [${pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    ...pages.flatMap((text, i) => {
      const stream = `BT /F1 10 Tf 40 700 Td (${text}) Tj ET`;
      return [
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`,
        `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
      ];
    }),
  ];
  let body = '%PDF-1.4\n';
  const offsets = objects.map((o, i) => { const at = body.length; body += `${i + 1} 0 obj\n${o}\nendobj\n`; return at; });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  return Buffer.from(`${body}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
}
