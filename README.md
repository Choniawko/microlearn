# MicroLearn

**[▶ Otwórz aplikację](https://choniawko.github.io/microlearn/)**

Mikronauka zamiast scrollowania. Otwierasz aplikację i od razu widzisz kartę do przeczytania, obejrzenia albo rozwiązania. Przesuwasz palcem i dostajesz następną. Nie ma konta, planu dnia, punktów ani serii.

Zestaw startowy ma 137 kart z elektrotechniki i energetyki, w tym 14 interaktywnych symulacji. Wszystko działa bez sieci i bez klucza API.

## Na telefonie

1. Otwórz na telefonie [choniawko.github.io/microlearn](https://choniawko.github.io/microlearn/).
2. iPhone, Safari: **Udostępnij → Do ekranu początkowego**. Android, Chrome: **⋮ → Zainstaluj aplikację**.
3. Uruchom ją raz z ikony przy włączonym internecie. Potem działa offline.

Na iPhonie dodaj ikonę, zanim zaczniesz się uczyć: aplikacja z ekranu początkowego ma osobną pamięć niż karta w Safari. Postęp przeniesiesz między nimi eksportem i importem.

Dane są tylko na Twoim urządzeniu. Safari może usunąć dane strony, której długo nie otwierasz. Ikona na ekranie początkowym zmniejsza to ryzyko, ale kopia z **Biblioteka → Ustawienia → Eksportuj dane** jest jedynym pewnym zabezpieczeniem.

## Jak korzystać

| Energia | Co dostajesz |
|---|---|
| Niska | Czytanie, animacje, ciekawostki. Nic nie trzeba klikać. |
| Średnia | Krótkie pytania, fiszki, symulacje z suwakami. |
| Wysoka | Zadania, wyprowadzenia, wzory. |

Zmiana energii zostawia bieżącą kartę i dobiera od nowa następne. Na komputerze karty zmieniają strzałki ↑ ↓.

## Uruchomienie lokalne

Potrzebny jest Node.js 22 lub nowszy.

```sh
npm install
npm run dev            # wersja deweloperska
npm run build          # wersja produkcyjna w dist/
npm run preview        # podgląd produkcyjnej, razem z trybem offline
```

Podgląd na telefonie w tej samej sieci Wi-Fi: `npm run dev -- --host`. Instalacja i tryb offline wymagają HTTPS, więc sprawdzisz je dopiero po publikacji.

## Publikacja na GitHub Pages

1. W repozytorium: **Settings → Pages → Source: GitHub Actions**. Robi się to raz.
2. Każdy push na `main` uruchamia testy i publikuje aplikację (`.github/workflows/deploy.yml`). Czerwony test wstrzymuje publikację.

Ścieżki są względne, więc nazwa repozytorium nie wymaga konfiguracji. `dist/` można też wrzucić na dowolny hosting plików statycznych z HTTPS.

## Testy

```sh
npm run check          # wszystko naraz
npm run typecheck
npm run lint
npm test               # fizyka, treść, silniki, dane
npm run build && npm run e2e
```

Testy e2e działają na zbudowanej wersji. Przed pierwszym uruchomieniem: `npx playwright install chromium`.

## Własne materiały

**Biblioteka → Materiały** przyjmuje tekst, pliki `.txt`, `.md` i PDF z warstwą tekstową. Każda karta trafia najpierw do sprawdzenia i wchodzi do strumienia dopiero po Twoim zatwierdzeniu.

- **Bez AI** (domyślnie): karty powstają ze zdań typu „X to…”. Tekst nie opuszcza urządzenia.
- **Lokalny lub inny**: serwer zgodny z OpenAI, np. Ollama. Musi zezwalać na połączenia ze strony: `OLLAMA_ORIGINS=https://<konto>.github.io ollama serve`. Strona z HTTPS połączy się z `localhost` tylko na tym samym komputerze, nie z telefonu.
- **Claude**: wymaga klucza z Claude Console i identyfikatora modelu z dokumentacji Claude. Klucz jest zapisany na urządzeniu bez szyfrowania i nie trafia do eksportu. Użyj osobnego klucza z limitem wydatków.

Integracje z modelami sprawdzono tylko na atrapach, bez prawdziwego połączenia.

## Zanim zaufasz treści

Karty startowe powstały z pomocą AI. Obliczenia i zachowanie symulacji sprawdzają testy, ale **żaden specjalista nie zrecenzował treści**. Pozycje literatury na kartach wskazują, gdzie sprawdzić temat, i nie są cytatami. Błąd zgłosisz na karcie: **Więcej → Zgłoś błąd merytoryczny**. Zakres przeglądu i źródła: [docs/WERYFIKACJA.md](docs/WERYFIKACJA.md).

Karty o bezpieczeństwie nie zastępują szkolenia, uprawnień ani obowiązujących norm. Dobór tematów do kierunków Politechniki Poznańskiej oraz ELE.02 i ELE.05 to założenie autora, a nie oficjalny program.

## Dokumentacja

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): budowa, decyzje, uproszczenia modeli
- [docs/PLAN.md](docs/PLAN.md): etapy i stan MVP
- [ROADMAP.md](ROADMAP.md): co dalej
- [AGENTS.md](AGENTS.md): zasady pracy z kodem
