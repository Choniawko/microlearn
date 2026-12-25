# Zasady pracy z kodem

## Komendy

`npm run dev`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run e2e`, `npm run check` (wszystko).
E2e działa na `dist/`, więc najpierw build. Nie uruchamiaj równolegle drugiego `vite preview`.

## Granice

- `src/domain`, `src/engine`, `src/physics` pozostają czystym TypeScriptem: bez Reacta, DOM, magazynu. Czas i losowość przychodzą jako argumenty.
- Typy wynikają ze schematów Zod w `src/domain/schemas.ts`. Nie pisz ich drugi raz.
- Postęp zmieniają tylko zdarzenia. Nie zapisuj stanu pochodnego.
- Zdarzenia w dzienniku są niezmienne. Nowe pola muszą być opcjonalne albo mieć wartość domyślną, bo użytkownicy mają stare dane i kopie.
- Obejrzenie karty nigdy nie oznacza opanowania.

## Karta

Dodaj wpis `card(...)` w `src/content/cards/`. Jedna myśl na kartę, do około 350 znaków treści, tytuł mówi coś konkretnego.

- Każde obliczenie dostaje `checks: [chk('wyrażenie', wynik)]`.
- Dystraktory w pytaniach mają być prawdopodobne, a `why` wyjaśnia powód.
- `SOURCES` to literatura do sprawdzenia, nie cytat. Nie wymyślaj numerów stron ani punktów norm.
- Nie oznaczaj karty jako zatwierdzonej przez człowieka, jeśli nikt jej nie zatwierdził.
- Id karty jest trwałe: wskazuje na nie historia użytkownika.

## Symulacja

1. Model w `src/physics` z testem porównującym go ze wzorem lub prawem zachowania.
2. Widok w `src/sims` przez `useSimulation`, `SimFrame`, `Svg`. Id w `src/domain/visuals.ts`, rejestr w `src/sims/index.tsx`.
3. Animacja rusza tylko na aktywnej karcie, ma pauzę i jest czytelna w bezruchu.
4. Prawy dolny róg obrazu zajmuje przycisk pauzy: nie umieszczaj tam podpisów.
5. Uproszczenia modelu dopisz w `docs/ARCHITECTURE.md`.

Kolory mają stałe znaczenie: `--u` napięcie, `--i` prąd, `--p` moc, `--b` pole. Nie używaj ich dekoracyjnie.

## Interfejs

- Tekst po polsku, krótko, bez poganiania, punktów, serii i poczucia winy.
- Cel dotykowy ma co najmniej 40 px wysokości. Sprawdzaj 375×667 i 390×664, oba motywy i mniejszy ruch.
- Karta powinna mieścić się bez przewijania. Wyjątkiem są rozbudowane symulacje.

## Prywatność

Repozytorium jest publiczne. Nie dodawaj kluczy, adresów e-mail, eksportów danych ani skanów podręczników.
