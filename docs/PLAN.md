# Plan wdrożenia i stan MVP

| Etap | Zakres | Sprawdzenie | Stan |
|---|---|---|---|
| 1. Fundament | Schematy, biblioteka, granice warstw | testy treści, lint | gotowe |
| 2. Fizyka | Obwody, maszyny, sieci | porównanie z wynikami analitycznymi | gotowe |
| 3. Silniki | Postęp, powtórki, rekomendacje | scenariusze użytkownika | gotowe |
| 4. Treść | 137 kart, 70 pojęć, 4 ścieżki | spójność grafu, obliczenia na kartach | gotowe, bez recenzji specjalisty |
| 5. Wizualizacje | 14 symulacji, 34 schematy | przegląd na ekranie w obu motywach | gotowe |
| 6. Interfejs | Strumień, mapa, postęp, biblioteka | e2e na iPhone, SE, iPad, desktop | gotowe |
| 7. Dane | IndexedDB, eksport, import, offline | e2e | gotowe |
| 8. Materiały | Potok bez AI, PDF, dostawcy LLM | e2e bez AI; dostawcy na atrapach | dostawcy niesprawdzeni na żywo |
| 9. Publikacja | GitHub Actions, Pages | build w podkatalogu, offline | gotowe |

Testy e2e używają Chromium z wymiarami urządzeń Apple. Zachowanie w Safari na prawdziwym iPhonie trzeba sprawdzić ręcznie.
