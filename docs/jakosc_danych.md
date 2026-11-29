# Raport jakości danych

## Zbiór 1: Ceny hurtowe paliw Orlen - dane surowe

**Plik:** `data/data_raw/fuel_prices.csv`  
**Liczba rekordów:** 9715  
**Liczba kolumn:** 8  
**Zakres dat:** 2019-01-01 - 2026-11-11

Kontrolę jakości przeprowadzono w notebooku `raport_jakosci_danych.ipynb`.

| Problem | Zakres | Planowane działanie | Kto |
|---|---|---|---|
| Braki w lokalizacji | 100% | Kolumny lokalizacji pominięto w zbiorze oczyszczonym [DONE] | Michał |
| Braki w `unit` | 73,48% | W procesie oczyszczania uzupełniono jednostki na PLN/m3 [DONE] | Michał |
| Braki w `publishFrom` | 4080 rekordów (42%) | Wszystkie 5635 dostępnych dat publishFrom są zgodne z effectiveDate. Do analizy wykorzystano kompletną kolumnę effectiveDate, bez uzupełniania braków w publishFrom [DONE] | Daniel |
| Wartości odstające | 174 rekordy | Przeanalizowano 174 wartości odstające metodą IQR: 118 w 2022 r. i 56 w 2026 r. Odchylenia mogą wynikać z sytuacji geopolitycznej oraz zmian cen ropy naftowej. Nie potwierdzono bezpośredniego związku dla poszczególnych notowań. Wartości pozostawiono bez automatycznego usuwania [DONE] | Daniel |
| Przerwy czasowe | 437 na paliwo | Przeanalizowano 437 przerw na paliwo. Najczęstsze były przerwy 3-dniowe (351 przypadków), a dłuższe często przypadały na okresy świąteczne. Zdecydowano o pozostawieniu przerw bez sztucznego uzupełniania danych [DONE] | Daniel |
| Duplikaty i błędne wartości | 0 rekordów | Brak konieczności poprawiania duplikatów, dat i cen zerowych lub ujemnych [DONE] | Daniel |
| Daty z przyszłości | 0 rekordów | Brak konieczności korekty [DONE] | Daniel |
| Rodzaje paliw nieodpowiednie do analizy | ONArctic2 i OnEkoterm (3886 rekordów) | Wykluczono dwa rodzaje paliw ze zbioru oczyszczonego [DONE] | Michał |

### Uwagi do danych surowych

- Dane dotyczą cen hurtowych paliw, a nie cen detalicznych na stacjach.
- W kolumnie `unit` występuje 2576 wartości `PLN/m3` oraz 7139 braków.
- Wartości odstające wykryto metodą IQR. Nie oznacza to automatycznie błędnych danych.
- Najdłuższa przerwa między notowaniami wynosi 6 dni.
- Z analizy wykluczono ONArctic2 i OnEkoterm (łącznie 3886 rekordów). W zbiorze oczyszczonym pozostawiono Pb95, Pb98 i ONEkodiesel.
- Na potrzeby dalszej analizy dane paliwowe zagregowano do częstotliwości miesięcznej z wykorzystaniem mediany cen.
- Aktualnym zbiorem wykorzystywanym w dalszej analizie paliw jest `data/paliwa_mediany_miesieczne.csv`.
- Raport należy aktualizować po dodaniu kolejnych zbiorów danych.

## Zbiór 2: Ceny hurtowe paliw Orlen - dane oczyszczone i zagregowane miesięcznie

**Plik:** `data/paliwa_mediany_miesieczne.csv`  
**Liczba rekordów:** 282  
**Liczba kolumn:** 5  
**Zakres danych:** 2019-01 - 2026-10  
**Częstotliwość:** miesięczna

Raport przygotowano na podstawie analizy wykonanej w notebooku `ZPA_paliwa.ipynb` oraz niezależnej kontroli jakości w notebooku `raport_jakosci_danych.ipynb`.

| Problem | Zakres | Planowane działanie | Kto |
|---|---|---|---|
| Niezgodna częstotliwość danych paliw i żywności | Notowania dzienne paliw | Zagregowano ceny paliw do częstotliwości miesięcznej z wykorzystaniem mediany [DONE] | Michał |
| Niezgodny zakres czasowy | Listopad 2026 r. | Wykluczono 21 notowań z listopada 2026 r. ze względu na brak odpowiadających danych żywności [DONE] | Michał |
| Brakujące wartości | 0 rekordów | Nie wykryto braków w żadnej z pięciu kolumn [DONE] | Daniel |
| Duplikaty wierszy | 0 rekordów | Brak konieczności usuwania duplikatów [DONE] | Daniel |
| Duplikaty kluczy | 0 rekordów | Potwierdzono unikalność kombinacji roku, miesiąca i rodzaju paliwa [DONE] | Daniel |
| Nieprawidłowe ceny | 0 rekordów | Nie wykryto cen zerowych, ujemnych ani wartości o nieprawidłowym formacie [DONE] | Daniel |
| Nieprawidłowe daty | 0 rekordów | Potwierdzono zgodność kolumny data z kolumnami rok i miesiac [DONE] | Daniel |
| Brakujące miesiące | 0 | Każdy z trzech rodzajów paliw posiada komplet 94 obserwacji miesięcznych [DONE] | Daniel |
| Błędne przeliczenie cen i agregacja | 0 rekordów | Potwierdzono zgodność wszystkich 282 median miesięcznych z cenami obliczonymi na podstawie danych surowych po przeliczeniu PLN/m3 na PLN/l [DONE] | Daniel |
| Wartości odstające (IQR) | 6 rekordów | Wykryto 4 wartości odstające dla ONEkodiesel, 1 dla Pb95 oraz 1 dla Pb98. Zweryfikowano ich zgodność z medianami obliczonymi z danych surowych. Nie stwierdzono błędów agregacji. Pozostawiono wartości bez automatycznego usuwania [DONE] | Daniel |

### Uwagi do danych oczyszczonych

- W zbiorze pozostawiono trzy rodzaje paliw: Pb95, Pb98 i ONEkodiesel.
- Przed agregacją miesięczną zbiór obejmował 5808 pojedynczych notowań, po 1936 dla każdego rodzaju paliwa.
- Po agregacji otrzymano 282 rekordy, po 94 obserwacje miesięczne dla każdego rodzaju paliwa.
- Ceny wyrażono w PLN/l.
- Zastosowano medianę miesięczną ze względu na jej mniejszą wrażliwość na wartości skrajne.
- Dane obejmują okres od stycznia 2019 r. do października 2026 r.
- Kolumna `data` zawiera pierwszy dzień danego miesiąca.
- Wartości odstające wykryto metodą IQR, stosując współczynnik 1,5 osobno dla każdego rodzaju paliwa.
- Wartości odstające nie oznaczają automatycznie błędów danych.
- Zbiór jest kompletny pod względem miesięcy i zgodny czasowo z danymi żywności.
- Poprzedni zbiór dzienny `fuel_prices_clean.csv` został przeniesiony do archiwum.

## Zbiór 3: Ceny produktów spożywczych GUS - dane surowe

**Plik:** `ceny-detaliczne-zywnosci.csv`  
**Liczba rekordów:** 4848  
**Liczba kolumn:** 16  
**Liczba produktów:** 24  
**Zakres danych:** 2010-01 - 2026-10  
**Częstotliwość:** miesięczna  
**Zakres wykorzystany w projekcie:** 2019-01 - 2026-10 (2256 rekordów)

Kontrolę jakości przeprowadzono w notebooku `raport_jakosci_danych.ipynb`.

| Problem | Zakres | Planowane działanie | Kto |
|---|---|---|---|
| Braki w kolumnie `Status od` | 4848 rekordów (100%) | Zidentyfikowano braki w kolumnie opisowej, które nie dotyczą wartości cenowych [DONE] | Daniel |
| Braki w kolumnie `Uwaga wydawcy` | 4848 rekordów (100%) | Zidentyfikowano braki w kolumnie opisowej [DONE] | Daniel |
| Braki w kolumnie `Przerwa w szeregu` | 4847 rekordów (99,98%) | Przeanalizowano jedyną dostępną informację o zmianie definicji produktu [DONE] | Daniel |
| Brakujące ceny | 0 obserwacji | Nie wykryto brakujących ani nienumerycznych cen [DONE] | Daniel |
| Ceny zerowe i ujemne | 0 obserwacji | Wszystkie ceny w kontrolowanym pliku są dodatnie [DONE] | Daniel |
| Duplikaty wierszy | 0 rekordów | Nie wykryto identycznych rekordów [DONE] | Daniel |
| Duplikaty kluczy | 0 rekordów | Potwierdzono unikalność kombinacji identyfikatora produktu i okresu [DONE] | Daniel |
| Zmiana definicji produktu | Styczeń 2025 r. | Zidentyfikowano zmianę produktu z polędwicy drobiowej na polędwicę lub szynkę drobiową. Zmiana ogranicza porównywalność cen w czasie [DONE] | Daniel |
| Różnica względem wcześniejszego pliku źródłowego | 22 ceny zerowe opisane we wcześniejszym zbiorze | W aktualnym pliku GUS nie stwierdzono cen zerowych. Przyczyna rozbieżności wymaga wyjaśnienia | Daniel |
| Szerszy zakres czasowy danych źródłowych | 2010-01 - 2026-10 | Do projektu przyjęto okres od stycznia 2019 r. do października 2026 r. [DONE] | Michał |
| Dobór produktów do koszyka | 15 z 24 produktów | Przygotowano stały koszyk produktów wykorzystywany w dalszej analizie [DONE] | Michał |
| Brak pliku źródłowego w repozytorium | 1 plik CSV | Umieścić kontrolowany zbiór źródłowy w folderze data/data_raw/ | Michał |

### Uwagi do danych surowych żywności

- Dane pochodzą z Głównego Urzędu Statystycznego (GUS) i dotyczą cen detalicznych produktów spożywczych.
- Pełny zbiór obejmuje 24 produkty oraz 202 miesiące.
- Po ograniczeniu zakresu do lat 2019-2026 otrzymano 2256 rekordów.
- W kontrolowanym pliku nie występują ceny zerowe, ujemne ani brakujące.
- Brakujące wartości dotyczą wyłącznie trzech kolumn opisowych.
- W styczniu 2025 r. GUS odnotował zmianę definicji produktu drobiowego.
- Produkt drobiowy nie znajduje się w końcowym koszyku 15 produktów.
- Potwierdzono zgodność wszystkich 1410 cen oczyszczonego koszyka z kontrolowanym plikiem źródłowym GUS.
- Przyjęty koszyk ma charakter analityczny i nie stanowi oficjalnego koszyka konsumpcyjnego GUS.
- Poprzedni zbiór roczny `CENY.csv` został przeniesiony do archiwum.

## Zbiór 4: Ceny produktów spożywczych GUS - dane oczyszczone

**Plik:** `data/jedzenie_clean.csv`  
**Liczba rekordów:** 15  
**Liczba kolumn:** 96  
**Liczba obserwacji cenowych:** 1410  
**Zakres danych:** 2019-01 - 2026-10  
**Częstotliwość:** miesięczna

Raport przygotowano na podstawie analizy wykonanej w notebooku `ZPA_analiza_opisowa_jedzenie.ipynb` oraz niezależnej kontroli jakości w notebooku `raport_jakosci_danych.ipynb`.

| Problem | Zakres | Planowane działanie | Kto |
|---|---|---|---|
| Dobór produktów do stałego koszyka | 15 z 24 produktów | Wybrano 15 produktów posiadających kompletną historię cen [DONE] | Michał |
| Brakujące wartości | 0 | Nie wykryto brakujących wartości w zbiorze oczyszczonym [DONE] | Daniel |
| Duplikaty wierszy | 0 rekordów | Nie wykryto identycznych wierszy [DONE] | Daniel |
| Duplikaty nazw produktów | 0 rekordów | Każdy produkt występuje w zbiorze dokładnie jeden raz [DONE] | Daniel |
| Nieprawidłowe ceny | 0 obserwacji | Nie wykryto cen zerowych, ujemnych ani wartości o nieprawidłowym formacie [DONE] | Daniel |
| Brakujące miesiące | 0 | Wszystkie 15 produktów posiada komplet 94 miesięcznych cen [DONE] | Daniel |
| Format danych liczbowych | Przecinek dziesiętny | Podczas wczytywania CSV należy stosować separator średnikowy oraz przecinek jako separator dziesiętny [DONE] | Michał |
| Niezgodność z danymi źródłowymi | 0 obserwacji | Potwierdzono zgodność wszystkich 1410 cen z danymi surowymi [DONE] | Daniel |
| Wartości odstające (IQR) | 7 obserwacji | Wykryto wartości odstające dotyczące ziemniaków i cebuli. Potwierdzono ich zgodność z danymi źródłowymi. Nie ma podstaw do automatycznego usuwania tych wartości [DONE] | Daniel |
| Zgodność czasowa z danymi paliw | 94 miesiące | Potwierdzono zgodność zakresu miesięcy z plikiem paliwa_mediany_miesieczne.csv [DONE] | Daniel |

### Uwagi do danych oczyszczonych żywności

- Zbiór zawiera 15 produktów tworzących stały koszyk zakupowy.
- Dane zapisano w formacie szerokim.
- Zbiór składa się z kolumny `Produkt`, 94 kolumn z cenami miesięcznymi oraz dodatkowej kolumny `zmiana_2019_01_2026_10`.
- Dodatkowa kolumna przedstawia procentową zmianę ceny produktu pomiędzy styczniem 2019 r. a październikiem 2026 r.
- Wszystkie produkty posiadają kompletną historię cen w analizowanym okresie.
- Ceny dotyczą jednostek i ilości określonych w nazwach produktów.
- Wartości odstające wykryto metodą IQR ze współczynnikiem 1,5, osobno dla każdego produktu.
- Wartości odstające mogą wynikać między innymi z sezonowości cen produktów rolnych. Ich występowanie nie oznacza automatycznie błędów danych.
- Nie ma konieczności uzupełniania brakujących cen ani usuwania duplikatów.
- Dane żywności i paliw obejmują ten sam okres, co umożliwia przeprowadzenie wspólnej analizy miesięcznej.
