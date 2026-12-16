# ZPA26-27 Gr5 – Wpływ cen paliw na koszt koszyka żywności

**Zespół 5 · Orlen Advanced Analytics** – Remigiusz Zając, Daniel Wojtyczka, Michał Stachyra, Szymon Ignacy, Mariusz Borczuk

Projekt bada, czy zmiany hurtowych cen paliw ORLEN pomagają wyjaśnić i prognozować ceny detaliczne podstawowych produktów żywnościowych (GUS) oraz jak zmieniał się koszt stałego koszyka 15 produktów i siła nabywcza konsumentów w latach 2019–2026.

> **Pierwszy raz w projekcie?** Zacznij od [przewodnika po projekcie](docs/przewodnik.md) – prowadzi od pytania badawczego, przez drogę jednej liczby (cena cukru) przez cały pipeline, po interpretację wyników i aplikacji.

Repozytorium zawiera:

1. **skrypty pobierające dane** z API ORLEN i GUS,
2. **odtwarzalny pipeline w Pythonie**: preprocessing → inżynieria cech → modele M0–M4 → eksperymenty E1–E5 → prognoza scenariuszowa,
3. **aplikację webową (React + Vite)** z trzema portalami: notowania ORLEN, koszyk GUS oraz wyniki modeli i eksperymentów,
4. dokumentację (`docs/`), notebooki analityczne (`notebooks/`), raporty (`reports/`) i dziennik zespołu (`team-log/`).

---

## Spis treści

- [Szybki start](#szybki-start)
- [Wymagania](#wymagania)
- [Struktura repozytorium](#struktura-repozytorium)
- [Krok 1 – pobranie danych surowych](#krok-1--pobranie-danych-surowych-opcjonalnie)
- [Krok 2 – pipeline danych, modele i eksperymenty](#krok-2--pipeline-danych-modele-i-eksperymenty)
- [Krok 3 – aplikacja webowa](#krok-3--aplikacja-webowa)
- [Modele, walidacja i eksperymenty](#modele-walidacja-i-eksperymenty)
- [Jak dodać nowy eksperyment](#jak-dodać-nowy-eksperyment)
- [Dokumentacja i notebooki](#dokumentacja-i-notebooki)
- [Rozwiązywanie problemów](#rozwiązywanie-problemów)

---

## Szybki start

```bash
# 1. Zależności Pythona (pipeline i modele)
pip install -r requirements.txt

# 2. Zależności aplikacji webowej
npm install

# 3. Przetworzenie danych, modele, eksperymenty i eksport wyników dla aplikacji (~10 s)
npm run pipeline            # = python3 -m src.pipeline.run_all

# 4. Uruchomienie aplikacji
npm run dev                 # http://localhost:5173/
```

Wyniki modeli i eksperymentów są dostępne od razu pod adresem **http://localhost:5173/#modele** (portal „MODELE”).

> Wygenerowane pliki (`data/processed/`, `public/data/processed/`, `reports/eksperymenty/`, `docs/eksperymenty.md`) są zapisane w repozytorium, więc aplikacja działa także bez uruchamiania pipeline'u. Krok 3 jest potrzebny tylko po zmianie danych lub kodu modeli.

## Wymagania

| Narzędzie | Wersja | Do czego |
| --- | --- | --- |
| Python | 3.11+ | pipeline, modele, notebooki, skrypty pobierające |
| pandas, numpy, scikit-learn, statsmodels | wg `requirements.txt` | przetwarzanie danych i modele |
| Node.js | 20.19+ lub 22.12+ (wymóg Vite 8) | aplikacja webowa |
| npm | 10+ | instalacja zależności frontendu |

Na Windowsie zamiast `python3` użyj `python` (również w `npm run pipeline` – można uruchomić bezpośrednio `python -m src.pipeline.run_all`). Zalecane jest wirtualne środowisko:

```bash
python3 -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt
```

## Struktura repozytorium

```
ZPA26-27Gr5/
├── data/
│   ├── data_raw/                  # DANE SUROWE – tylko do odczytu (wynik skryptów pobierających)
│   │   ├── fuel_prices.csv        #   9 715 notowań ORLEN (5 paliw, 2019-01 – 2026-11)
│   │   └── ceny_zywnosci_gus_2019_2026.csv   # 2 256 cen GUS (24 produkty × 94 miesiące)
│   ├── processed/                 # DANE PRZETWORZONE – generuje pipeline
│   │   ├── paliwa_dzienne_clean.csv
│   │   ├── paliwa_mediany_miesieczne.csv
│   │   ├── zywnosc_ceny_miesieczne.csv          # format długi, z kategorią i flagą outlier_iqr
│   │   ├── zywnosc_ceny_miesieczne_szeroki.csv  # format szeroki (produkt × miesiąc)
│   │   ├── cechy_model.csv / cechy_model_encoded.csv   # cechy modeli (z one-hot)
│   │   └── raport_jakosci.json    # wyniki automatycznych kontroli jakości
│   ├── paliwa_mediany_miesieczne.csv, jedzenie_clean.csv   # pliki z etapu EDA (referencja)
│   └── data_old/                  # archiwalne pliki pośrednie
├── src/
│   ├── fuel_scraper.py            # pobieranie cen hurtowych ORLEN
│   ├── eatables_scraper.py        # pobieranie cen żywności z API GUS (DBW)
│   ├── pipeline/                  # ODTWARZALNY PIPELINE (Python)
│   │   ├── config.py              #   ścieżki, koszyk, podział train/test, kryterium sukcesu
│   │   ├── preprocessing.py       #   data_raw → data/processed + kontrola jakości
│   │   ├── features.py            #   inżynieria cech (lagi, sin/cos, cechy paliw)
│   │   ├── models.py              #   modele M0–M4 i metryki
│   │   ├── experiments.py         #   eksperymenty E1–E5
│   │   ├── forecast.py            #   prognoza SARIMAX 11.2026–12.2027 (3 scenariusze ON)
│   │   ├── export.py              #   JSON dla aplikacji, CSV raportów, docs/eksperymenty.md
│   │   └── run_all.py             #   uruchamia wszystko po kolei
│   ├── App.jsx, main.jsx          # aplikacja React
│   ├── components/                # widoki ORLEN, GUS, research/ (portal MODELE), charts/
│   ├── services/                  # gusBdlApi.js, processedData.js (wczytywanie wyników pipeline'u)
│   └── utils/csvParser.js         # parsowanie CSV w przeglądarce
├── public/data/
│   ├── csv/                       # pliki CSV dostępne w aplikacji (ORLEN, GUS, wydarzenia)
│   ├── images/                    # wykresy z EDA i logotypy
│   └── processed/                 # JSON-y z pipeline'u: dashboard, models, experiments, forecast, quality
├── notebooks/                     # EDA, raport jakości, 02_modeling.ipynb (pierwsze modele)
├── reports/
│   ├── MT_raport_Orlen_Advanced_Analytics.pdf   # raport midterm
│   └── eksperymenty/              # tabele wyników M0–M4 i E1–E5 (CSV, generowane)
├── docs/
│   ├── dane.md                    # plan pozyskiwania danych
│   ├── jakosc_danych.md           # raport jakości danych
│   ├── przewodnik.md              # przewodnik po projekcie dla nowych osób
│   ├── slownik_zmiennych.md       # słownik zmiennych (surowe + cechy modeli)
│   └── eksperymenty.md            # wyniki modeli i eksperymentów (generowany)
├── team-log/                      # notatki ze spotkań zespołu
├── requirements.txt, package.json, vite.config.js
└── .env                           # klucz API GUS BDL (VITE_GUS_API_KEY)
```

## Krok 1 – pobranie danych surowych (opcjonalnie)

Dane surowe są już w `data/data_raw/`. Aby pobrać je ponownie (np. z nowszymi miesiącami):

```bash
cd src
python3 fuel_scraper.py        # → ../data/data_raw/fuel_prices.csv   (ORLEN, produkty 41–47, ~25 s)
python3 eatables_scraper.py    # → ../data/data_raw/ceny_zywnosci_gus_2019_2026.csv (GUS DBW, przekrój 740)
cd ..
```

Skrypty zapisują pliki ścieżką względną `../data/data_raw/`, dlatego uruchamiamy je z katalogu `src/`. Po pobraniu nowych danych zaktualizuj `END_MONTH` w `src/pipeline/config.py` (ostatni miesiąc dostępny w obu źródłach) i uruchom pipeline.

## Krok 2 – pipeline danych, modele i eksperymenty

```bash
python3 -m src.pipeline.run_all     # z katalogu głównego repozytorium
```

Pipeline wykonuje kolejno (log w konsoli pokazuje wynik każdego etapu):

| Etap | Moduł | Co robi | Wynik |
| --- | --- | --- | --- |
| 1. Preprocessing | `preprocessing.py` | wczytuje `data/data_raw/` bez modyfikacji; wyklucza ONArctic2/OnEkoterm; PLN/m³ → PLN/l; mediana miesięczna; odcina miesiące bez danych GUS; wybiera stały koszyk 15 produktów; oznacza outliery IQR; sprawdza duplikaty, daty, ceny ≤ 0, kompletność; weryfikuje, że odtwarza pliki EDA | `data/processed/*.csv`, `raport_jakosci.json` |
| 2. Cechy | `features.py` | cechy czasowe (miesiąc, sin/cos), lagi ceny, dynamika m/m i r/r, zmiany cen paliw z opóźnieniem 1–12 mies., zmienność 3M, kodowanie one-hot | `cechy_model.csv`, `cechy_model_encoded.csv` |
| 3. Modele | `models.py` | M0 naiwny, M1/M2 regresja, M3 SARIMA, M4 SARIMAX – identyczny protokół walk-forward | tabela metryk |
| 4. Eksperymenty | `experiments.py` | E1–E5 (warianty A/B, werdykt wg kryterium −5% RMSE) + przydatność cech paliwowych | wyniki per produkt i kategoria |
| 5. Prognoza | `forecast.py` | SARIMAX na całej historii, prognoza 11.2026–12.2027 w 3 scenariuszach ceny ON, 95% PI, współczynniki cech ON | koszyk, produkty, scenariusze |
| 6. Eksport | `export.py` | JSON dla aplikacji, CSV raportów, raport Markdown, roczny plik koszyka dla widoku GUS | `public/data/processed/*.json`, `reports/eksperymenty/*.csv`, `docs/eksperymenty.md`, `public/data/csv/gus_zywnosc/gus_zywnosc_koszyk_15_2019_2025.csv` |

Pojedyncze etapy można uruchomić osobno, np. `python3 -m src.pipeline.preprocessing`.

**Decyzje preprocessingu** (szczegóły w `docs/jakosc_danych.md`):
- **braki** – w cenach brak braków; przerw w notowaniach paliw (weekendy, święta) nie imputujemy, dane agregujemy medianą miesięczną; początkowe braki lagów wykluczają obserwacje z próby (bez imputacji),
- **outliery** – oznaczane kolumną `outlier_iqr`, nie usuwane (potwierdzone realne szoki cenowe 2022 r.),
- **kodowanie** – one-hot produktu i kategorii,
- **skalowanie** – `StandardScaler` dopasowywany tylko na zbiorze treningowym (wewnątrz pipeline'u sklearn), aby uniknąć wycieku danych.

## Krok 3 – aplikacja webowa

```bash
npm install
npm run dev          # serwer deweloperski: http://localhost:5173/
npm run build        # wersja produkcyjna do katalogu dist/
npm run preview      # podgląd wersji produkcyjnej
npm run lint         # oxlint
```

Przełącznik portali znajduje się na środku nagłówka. Portal można też otworzyć bezpośrednio adresem: `/#orlen`, `/#gus`, `/#modele`.

### Portal ORLEN – notowania hurtowe paliw

- Zbiory: `orlen_paliwa_pb95_2026.csv`, `orlen_paliwa_on_2026.csv`, pełna historia 2019–2026 i wydarzenia rynkowe (`public/data/csv/orlen_paliwa/`) oraz wgrywanie własnego CSV.
- Widoki: **Uproszczony** (podsumowanie), **Zaawansowany** (tabela z sortowaniem, wyszukiwaniem, regułami filtrowania, zaznaczaniem i eksportem do CSV UTF-8 z BOM, separator `;`), **Analiza** (wykresy historii cen, średnie kroczące, wydarzenia rynkowe).

### Portal GUS – koszyk żywności

- Dane: **rzeczywiste miesięczne ceny 15 produktów GUS** z `public/data/processed/dashboard.json` (wcześniej portal korzystał z danych demonstracyjnych – generator `gusBdlApi.generateBasketChunks` pozostał wyłącznie jako awaryjny fallback, gdy brak plików pipeline'u, i jest wtedy wyraźnie oznaczony banerem).
- Filtry: zakres dat, agregacja **miesiące / kwartały / lata**, kategorie koszyka (zboża, mięso, nabiał i jaja, warzywa i owoce, pozostałe).
- Widok **Analiza**: koszt koszyka na tle **prognozy SARIMAX (M4)** z 95% przedziałem predykcji i wyborem scenariusza ceny ON, ranking wzrostu cen produktów (plik `gus_zywnosc_koszyk_15_2019_2025.csv`), siła nabywcza i wpływ wydarzeń (`gus_zywnosc_wydarzenia.csv`). Archiwalny plik 13 produktów pozostaje do wyboru w menu bocznym.
- Wynagrodzenia (udział koszyka w budżecie, godziny pracy) bazują na stałej tabeli `GUS_EARNINGS_HISTORY` w `src/services/gusBdlApi.js` – są to przybliżone średnie roczne wartości referencyjne.

### Portal MODELE – modele i eksperymenty

Prezentuje wyniki pipeline'u (`public/data/processed/*.json`) w 7 sekcjach:

1. **Przegląd** – pytanie badawcze, hipotezy H1–H3, kryterium sukcesu, kluczowe wskaźniki.
2. **Dane** – indeks koszyka vs indeksy cen ON i Pb95 (wspólna skala 2019-01 = 100), indeksy kategorii, cena wybranego produktu, ranking zmian cen, korelacja zmian koszyka z opóźnioną zmianą ON; filtr zakresu czasu.
3. **Jakość danych** – lista automatycznych kontroli, outliery, podjęte decyzje.
4. **Modele M0–M4** – tabela metryk, wykres błędu (RMSE/MAE/MAPE), przydatność cech paliwowych, prognozy 1-miesięczne vs rzeczywistość (koszyk lub produkt, wybór modeli), RMSE per produkt.
5. **Eksperymenty E1–E5** – zbiorczy wykres zmiany RMSE względem progu −5%, karta każdego eksperymentu (cel, hipoteza, warianty, kryterium, werdykt), RMSE wariantów A/B per produkt i kategoria, koszyk w okresie testowym; dla E4 profil korelacji opóźnień i porównanie z EDA.
6. **Prognoza** – koszt koszyka 11.2026–12.2027 z 95% PI w scenariuszach ceny ON, porównanie z SARIMA, zmiany cen produktów, współczynniki cech ON i ich istotność.
7. **Wnioski** – generowane z aktualnych wyników.

Każda karta ma przycisk **„i”** z wyjaśnieniem: dlaczego wykres jest w analizie, jak uzyskano dane, co zmienia w analizie i jaki wniosek z niego płynie (najechanie – podgląd, kliknięcie – przypięcie do ponownego kliknięcia; liczby we wnioskach pochodzą z aktualnych wyników pipeline'u, teksty są w `src/components/research/chartInfo.js`). Każdy kluczowy wykres ma przełącznik **Wykres / Tabela**, a wykresy z kilkoma liniami – **przełączniki serii** (klik: ukryj/pokaż linię, dwuklik: pokaż tylko tę linię, „Pokaż wszystkie” przywraca; oś Y dopasowuje się do widocznych serii). Wykresy korzystają z wewnętrznej, bezzależnościowej biblioteki o API zgodnym z Recharts (`src/components/charts/RechartsComponents.jsx`: `ResponsiveContainer`, `LineChart`, `BarChart`, `ComposedChart`, `Line`, `Area`, `Bar`, `XAxis`, `YAxis`, `Tooltip`, `Legend`, `ReferenceLine`); obsługuje m.in. słupki grupowane (kilka `<Bar>`), kolor per słupek (`colorKey`) i pasma przedziałów (`<Area lowerKey=…>`).

## Modele, walidacja i eksperymenty

**Schemat walidacji (ustalony przed uruchomieniem modeli, `src/pipeline/config.py`):** trening do 12.2024, test 01.2025–10.2026; walidacja **walk-forward z horyzontem 1 miesiąca** (każda prognoza korzysta tylko z informacji z t−1); te same miesiące i produkty dla wszystkich modeli. Metryka główna **RMSE** (zł), dodatkowo MAE i MAPE. Wariant B eksperymentu jest przyjmowany, gdy obniża RMSE o **co najmniej 5%**.

| Model | Metoda | Dane |
| --- | --- | --- |
| M0 | model naiwny | ostatnia znana cena |
| M1 | regresja liniowa (cel: log-zmiana ceny m/m) | historia cen żywności |
| M2 | regresja liniowa | historia cen żywności + zmiany i zmienność cen paliw |
| M3 | SARIMA(1,1,1)(1,0,0)[12] | historia cen żywności |
| M4 | SARIMAX(1,1,1)(1,0,0)[12] | historia cen żywności + zmiany cen ON |

| Eksperyment | Wariant A | Wariant B |
| --- | --- | --- |
| E1 Analiza harmoniczna | regresja z numerem miesiąca | regresja z sin/cos miesiąca |
| E2 Sezonowość w SARIMAX | SARIMAX bez sezonowości | SARIMAX z sezonowością 12 mies. |
| E3 Regresja wg kategorii | jeden wspólny model | osobny model dla każdej kategorii |
| E4 Dobór opóźnień paliw | zmiana ON z opóźnieniem 1 mies. | opóźnienie (1–12) i paliwo dobrane na zbiorze train |
| E5 Zmienność cen paliw | zmiany cen paliw | zmiany + zmienność 3M |

**Aktualne wyniki** (pełne tabele: `docs/eksperymenty.md`, `reports/eksperymenty/`): najlepszy jest **M3 SARIMA** (RMSE 0,219 zł, −16% względem M0). Dodanie cech paliwowych pogarsza prognozy w obu rodzinach modeli (M1→M2 +34%, M3→M4 +20% RMSE). Potwierdzona została tylko hipoteza E2 (sezonowość w SARIMAX, −18,8% RMSE). Dobór opóźnień na zbiorze treningowym wskazał te same opóźnienia co EDA (cukier – ON 5 mies., ziemniaki – ON 3, cebula – Pb95 12, koszyk – ON 6), ale nie poprawił prognoz. Prognoza SARIMAX: koszyk ok. 167 zł w 11.2026 i ok. 164,5 zł w 12.2027; scenariusze ceny ON praktycznie nie zmieniają wyniku.

## Jak dodać nowy eksperyment

1. W `src/pipeline/experiments.py` dodaj funkcję tworzącą dwa zbiory prognoz (`pred_a`, `pred_b`) tym samym podziałem (`train`, `test`) – np. przez `M.predict_regression(...)` lub `M.predict_sarimax(...)` – i zwróć `_package("E6", tytul, cel, hipoteza, wariant_a, wariant_b, odpowiedzialny, pred_a, pred_b)`.
2. Dopisz wywołanie na liście `exps` w funkcji `run()`.
3. Uruchom `python3 -m src.pipeline.run_all`. Nowy eksperyment pojawi się automatycznie w `docs/eksperymenty.md`, w `reports/eksperymenty/` oraz w aplikacji (portal MODELE → Eksperymenty) – frontend nie wymaga zmian.
4. Nową cechę opisz w `docs/slownik_zmiennych.md`.

## Dokumentacja i notebooki

| Plik | Zawartość |
| --- | --- |
| `docs/przewodnik.md` | **przewodnik po projekcie** – jak to wszystko działa i jak czytać wyniki |
| `docs/dane.md` | plan pozyskiwania danych (źródła, formaty, odpowiedzialni) |
| `docs/jakosc_danych.md` | raport jakości danych dla 4 zbiorów + automatyczne kontrole pipeline'u |
| `docs/slownik_zmiennych.md` | słownik zmiennych surowych i cech modeli |
| `docs/eksperymenty.md` | wyniki M0–M4 i E1–E5 (generowany przez pipeline) |
| `notebooks/ZPA_paliwa.ipynb`, `ZPA_analiza_opisowa_jedzenie.ipynb`, `Analiza_paliwa_i_koszuka_lacznie.ipynb` | EDA paliw, żywności i analiza łączna |
| `notebooks/raport_jakosci_danych.ipynb` | analiza jakości danych |
| `notebooks/02_modeling.ipynb` | inżynieria cech i pierwsze modele (SARIMA/SARIMAX, regresja) – logika przeniesiona do `src/pipeline/` |
| `reports/MT_raport_Orlen_Advanced_Analytics.pdf` | raport midterm |
| `team-log/` | notatki ze spotkań (skład, decyzje, podział zadań) |

Notebooki uruchamia się poleceniem `jupyter notebook` z katalogu `notebooks/` (pliki CSV wczytywane są względem tego katalogu lub `data/`).

## Konfiguracja

Plik `.env` zawiera klucz API Banku Danych Lokalnych GUS używany przez przycisk odświeżania w portalu GUS:

```
VITE_GUS_API_KEY=<twój klucz z https://api.stat.gov.pl>
```

Zmienna jest wczytywana przez Vite w czasie budowania (`import.meta.env`). Klucz można też podać w menu bocznym aplikacji. Plik `.env` jest obecnie śledzony w repozytorium – w przypadku publikacji repozytorium klucz należy unieważnić i przenieść `.env` do `.gitignore`.

## Rozwiązywanie problemów

| Problem | Rozwiązanie |
| --- | --- |
| Portal MODELE pokazuje „Brak wyników modelowania” | uruchom `python3 -m src.pipeline.run_all` i odśwież stronę |
| Portal GUS pokazuje żółty baner „dane demonstracyjne” | jak wyżej – brak `public/data/processed/dashboard.json` |
| `ModuleNotFoundError: No module named 'src'` | uruchamiaj pipeline z katalogu głównego repozytorium (`python3 -m src.pipeline.run_all`) |
| Ostrzeżenia `divide by zero encountered in matmul` | fałszywe ostrzeżenia biblioteki BLAS na macOS – nie wpływają na wyniki (wyciszane w `run_all`) |
| `npm run dev` zgłasza nieobsługiwaną wersję Node | zaktualizuj Node.js do 20.19+ lub 22.12+ |
| Port 5173 zajęty | `npm run dev -- --port 5174` |
