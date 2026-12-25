# Architektura

## Warstwy

```
src/domain    typy i schematy Zod, biblioteka treści, bezpieczny kalkulator wyrażeń
src/physics   modele obwodów, maszyn i sieci: czyste funkcje
src/engine    powtórki, postęp, rekomendacje, statystyki, graf: czyste funkcje
src/content   pakiet startowy: dziedziny, pojęcia, ścieżki, karty
src/sims      14 symulacji (SVG, pole wirujące na Canvas)
src/figures   34 schematy SVG
src/ai        import dokumentów, potok generowania, weryfikacja, dostawcy
src/storage   port LearningRepository; adaptery IndexedDB i pamięciowy
src/app       stan aplikacji (Zustand) i powłoka
src/ui        strumień kart i widoki
```

`domain`, `engine` i `physics` nie importują Reacta, UI ani magazynu. Pilnuje tego ESLint. Te katalogi można przenieść bez zmian na serwer Node albo do aplikacji natywnej.

## Dziennik zdarzeń jest źródłem prawdy

Zapisujemy tylko zdarzenia: obejrzenie, odpowiedź, samoocenę, oznaczenie, zapisanie, termin, zgłoszenie. Postęp to ich projekcja (`replay`, `applyEvent`).

- Import i synchronizacja sprowadzają się do sumy zbiorów po `id`.
- Zmiana modelu pamięci przelicza całą historię, więc nie wymaga migracji.
- Koszt: czas startu rośnie z historią. Przy dziesiątkach tysięcy zdarzeń przyda się migawka projekcji.

## Cztery wymiary wiedzy

Znajomość, przypominanie, rozumienie i zastosowanie są liczone osobno dla każdego pojęcia. Samo oglądanie podnosi tylko znajomość, najwyżej do 60%. „Rozumiem” to słaby dowód. „Utrwalone” wymaga trzech poprawnych odpowiedzi w dwóch różnych dniach.

## Powtórki

Model wzorowany na FSRS: trwałość, trudność i krzywa zapominania. Jest uproszczony, a parametry dobrano ręcznie, bez dopasowania do danych. Plik `engine/srs.ts` można wymienić bez zmian w reszcie kodu.

## Rekomendacje

1. Wybór miejsca w strumieniu: nowe, powtórka, ćwiczenie, praktyka albo ciekawostka. Wygrywa to, któremu najbardziej brakuje do proporcji 35/25/20/15/5.
2. Ocena kandydatów sumą ważonych sygnałów z `DEFAULT_SIGNALS`: cele, poziom, wymagania wstępne, podstawy, zainteresowania, różnorodność, świeżość i inne.

Sygnał to obiekt `{ id, weight, score }`, więc nowy dodaje się bez zmian w silniku. Karta podaje powód wyboru w arkuszu „Więcej”. Wagi dobrano ręcznie i sprawdzono scenariuszami w testach.

## Potok AI

dokument → fragmenty ze stroną → jednostki wiedzy → szkice kart → recenzja → weryfikacja → zatwierdzenie przez człowieka

- Karta zna dokument, stronę i cytat. Cytat musi występować w tekście źródła.
- Weryfikatory sprawdzają strukturę, zgodność ze źródłem, arytmetykę, wzory, duplikaty i bezpieczeństwo. Błąd blokuje zatwierdzenie.
- Nowy dostawca implementuje jedną metodę interfejsu `LLMProvider`.
- Klucz w przeglądarce jest dopuszczalny w aplikacji osobistej. Wersja dla wielu osób potrzebuje pośrednika na serwerze.

## Decyzje

| Decyzja | Powód |
|---|---|
| Bez Three.js | Pokazywane zjawiska są płaskie: przekrój, wykres, schemat. Widok 2D jest czytelniejszy i nie dokłada setek kilobajtów. |
| Adresy w hashu | Statyczny hosting nie wymaga reguł przekierowań. |
| Service worker w trybie `prompt` | Aktualizacja nie przeładuje strony w środku karty. |
| Parser PDF i SDK Claude poza pamięcią startową | Ważą po około 0,5 MB i są opcjonalne. Zapisują się przy pierwszym użyciu. |
| Przewijanie wewnątrz karty | Dłuższe symulacje mieszczą się na małym ekranie, a przyciąganie między kartami pozostaje przewidywalne. |
| Kolory o stałym znaczeniu | Niebieski to napięcie, czerwony prąd, bursztynowy moc, zielony pole. Paletę sprawdzono pod kątem ślepoty barw. |

## Uproszczenia w symulacjach

- **RC, RL**: elementy idealne, rozwiązanie dokładne.
- **Pole wirujące**: sześć długich przewodów w powietrzu, bez żelaza.
- **Silnik indukcyjny**: wzór Klossa, sztywna sieć, ruch zwolniony i przeskalowany.
- **Maszyna synchroniczna**: biegun utajony, równanie kołysania z tłumieniem, wielkości względne.
- **Silnik DC**: jeden zwój, stąd pulsacja momentu.
- **Transformator**: idealny. Dla prądu stałego pokazuje brak indukcji, a nie prąd rozruchowy.
- **Straty linii**: rezystancja przewodu AFL-6 240 mm² i cos φ = 0,95, bez reaktancji i efektu ulotu. Obciążalność 645 A jest orientacyjna.
- **HEMS**: wzorcowy dzień letni, 12 kWh zużycia, sprawność cyklu 90%.

## Droga do backendu i synchronizacji

Adapter HTTP implementuje `LearningRepository`. Serwer przechowuje zdarzenia w tabeli z kluczem `(user_id, id)`, a klient wysyła brakujące i pobiera nowsze. Schematy Zod są wspólne dla obu stron. Ustawienia i karty użytkownika potrzebują reguły „ostatni zapis wygrywa”.
