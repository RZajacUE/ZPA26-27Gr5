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

**Plik:** `data/data_raw/ceny_zywnosci_gus_2019_2026.csv`  
**Liczba rekordów:** 2256  
**Liczba kolumn:** 14  
**Liczba produktów:** 24  
**Zakres danych:** 2019-01 - 2026-10  
**Częstotliwość:** miesięczna

Kontrolę jakości przeprowadzono w notebooku `raport_jakosci_danych.ipynb`.

| Problem | Zakres | Planowane działanie | Kto |
|---|---|---|---|
| Brakujące wartości | 0 rekordów | Nie wykryto brakujących wartości w zbiorze [DONE] | Daniel |
| Brakujące lub nienumeryczne ceny | 0 obserwacji | Potwierdzono poprawność formatu liczbowego cen [DONE] | Daniel |
| Ceny zerowe | 22 obserwacje | Zidentyfikowano ceny zerowe dotyczące polędwicy drobiowej od stycznia 2025 r. do października 2026 r. Produkt nie występuje w zbiorze oczyszczonym [DONE] | Daniel |
| Ceny ujemne | 0 obserwacji | Nie wykryto cen ujemnych [DONE] | Daniel |
| Duplikaty wierszy | 0 rekordów | Nie wykryto identycznych rekordów [DONE] | Daniel |
| Duplikaty kluczy | 0 rekordów | Potwierdzono unikalność kombinacji nazwy produktu, roku i identyfikatora miesiąca [DONE] | Daniel |
| Format okresów | 94 miesiące | Przekształcono identyfikatory roku i miesiąca do formatu YYYY-MM na potrzeby kontroli jakości. Potwierdzono zgodność z cenami w zbiorze oczyszczonym [DONE] | Daniel |
| Brakujące miesiące | 0 | Wszystkie 24 produkty posiadają komplet 94 obserwacji miesięcznych [DONE] | Daniel |
| Brak informacji o przerwach metodologicznych | Zbiór z API GUS | Plik nie zawiera informacji pozwalających jednoznacznie ustalić przyczynę występowania cen zerowych | Daniel |
| Dobór produktów do koszyka | 15 z 24 produktów | Przygotowano stały koszyk produktów wykorzystywany w dalszej analizie [DONE] | Michał |
| Brak pliku źródłowego w repozytorium | 1 plik CSV | Umieszczono oficjalny zbiór źródłowy w folderze data/data_raw/ [DONE] | Remek |

### Uwagi do danych surowych żywności

- Dane pobrano bezpośrednio z API Głównego Urzędu Statystycznego (GUS).
- Zbiór obejmuje 24 produkty oraz 94 miesiące, co daje 2256 obserwacji.
- Nie wykryto brakujących wartości, cen ujemnych ani duplikatów.
- Wykryto 22 ceny zerowe dotyczące polędwicy drobiowej za 1 kg.
- W 2025 r. występuje 12 cen zerowych, a w 2026 r. 10 cen zerowych.
- Przyczyna występowania cen zerowych nie została jednoznacznie ustalona.
- Cen zerowych nie należy interpretować jako rzeczywistych cen produktów.
- Produkt zawierający ceny zerowe nie znajduje się w końcowym koszyku 15 produktów.
- Pozostałe 23 produkty posiadają komplet dodatnich cen miesięcznych.
- Potwierdzono zgodność wszystkich 1410 cen oczyszczonego koszyka z oficjalnym plikiem źródłowym GUS.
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

## Automatyczna kontrola jakości w pipeline

Od wersji z pipeline'em (`python -m src.pipeline.run_all`) wszystkie powyższe kontrole są wykonywane automatycznie przy każdym przetworzeniu danych surowych z `data/data_raw/`. Wyniki trafiają do `data/processed/raport_jakosci.json` (oraz `public/data/processed/quality.json`, wyświetlanego w aplikacji w portalu **MODELE → 3. Jakość danych**).

- Pipeline odtwarza pliki z etapu EDA `data/paliwa_mediany_miesieczne.csv` i `data/jedzenie_clean.csv` z maksymalną różnicą 0 (kontrola odtwarzalności).
- Zgodność kolumny `data` z kolumnami `rok` i `miesiac` jest sprawdzana automatycznie (`zgodnosc_data_rok_miesiac`).
- Outliery IQR są oznaczane kolumną `outlier_iqr` (nie usuwane) w `data/processed/*.csv`.
