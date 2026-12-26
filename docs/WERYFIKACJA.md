# Weryfikacja treści kart

Przegląd z 26 grudnia 2026 objął 137 kart, 34 rysunki i opisy symulacji. Przeprowadziła go AI. **Nie zastępuje recenzji specjalisty.**

## Jak sprawdzano

- Obliczenia: testy porównują wyniki zapisane w `checks` z wartościami na kartach.
- Prawa fizyki i teoria obwodów: lektura każdej karty i rysunku, bez porównania z podręcznikiem strona po stronie.
- Normy, progi i dane techniczne z tabeli: porównanie ze źródłami wtórnymi. Pełne teksty norm są płatne i nie były dostępne.

## Fakty porównane ze źródłami

| Fakt | Źródło |
|---|---|
| Izolacja do 500 V: próba 500 V DC, co najmniej 1 MΩ (0,5 MΩ pochodzi ze starszej edycji) | [SEP, Wykonywanie pomiarów 2021](https://sep.com.pl/opracowania/opracowania_wykonywanie_pomiarow-2021.pdf) |
| Kryterium ⅔ dla mierzonej impedancji pętli, 50 V AC, kolejność prób, czasy 0,4 s i 0,2 s | jak wyżej |
| Dobór przewodu: I_B ≤ I_n ≤ I_z oraz I_2 ≤ 1,45 I_z | [SEP, Ochrona przed prądem przetężeniowym](https://sep.com.pl/opracowania/opracowania_ochrona_przed_pradem_przetezeniowym_w_instal_elekt_nn.pdf) |
| Charakterystyka D: 10 do 20 I_n | [ABB, MCB trip curves](https://library.e.abb.com/public/b5acf03b2a1f42e3b08ed2fc27672c30/What%20you%20need%20to%20know%20about%20MCB%20trip%20curves.pdf) |
| 1,13 I_n przez godzinę bez wyłączenia | [ETI, karta katalogowa](https://www.etigroup.eu//images/product_db/levels/pl-PL/3449_TD.pdf) |
| Pięć zasad bezpiecznej pracy | [DEHN](https://www.dehn-international.com/en/work-according-five-safety-rules) |
| FCR: 200 mHz i 30 s | [TenneT, Handboek FCR](https://netztransparenz.tennet.eu/fileadmin/user_upload/SO_NL/Handboek_FCR_voor_BSPs_-_EN_version.pdf) |
| Automatyczne odciążanie od 49 Hz | [Rozporządzenie (UE) 2017/2196, załącznik](https://legislation.gov.uk/eur/2017/2196/annex/2020-12-31) |
| 230 V ±10%, THD 8%, 95% tygodnia | [AGH, załącznik 5](https://home.agh.edu.pl/~jakenerg/pdf/zalaczniki/ZALACZNIK_5.pdf) |
| Żarnowiec: 716 MW, około 3600 MWh | [PGE za Gramwzielone](https://www.gramwzielone.pl/magazynowanie-energii/20174554/pge-potwierdza-plan-budowy-ogromnego-magazynu-energii) |

Bezpośrednio czytano tylko odpowiednie fragmenty opracowań SEP. Pozostałe pozycje sprawdzono przez streszczenia wyników wyszukiwania, więc odnośnik wskazuje stronę z tych wyników, a nie dokładny cytat.

## Czego nie potwierdzono

- Aktualnego brzmienia norm PN. Przed pracą przy instalacji sprawdź obowiązujące wydanie.
- Zgodności ścieżek nauki z programem Politechniki Poznańskiej i informatorami CKE.
- Pozycji literatury na kartach: wskazują, gdzie szukać tematu, a nie skąd pochodzi zdanie.
