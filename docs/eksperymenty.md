# Eksperymenty i porównanie modeli

> Plik generowany automatycznie przez `python -m src.pipeline.run_all` (2026-12-16 23:14). Nie edytować ręcznie.

## Schemat walidacji (ustalony przed uruchomieniem modeli)

- Zbiór treningowy: miesiące do **2024-12**; zbiór testowy: **2025-01 – 2026-10** (22 miesiące × 15 produktów = 330 prognoz).
- Walidacja **walk-forward** z horyzontem 1 miesiąca – każda prognoza korzysta wyłącznie z informacji dostępnych w miesiącu t-1. Brak losowego podziału.
- Metryka główna: **RMSE** [zł]; dodatkowo MAE, MAPE. Kryterium sukcesu eksperymentu: spadek metryki o **min. 5%** (wariant B vs A).
- Regresje przewidują logarytmiczną zmianę ceny m/m (prognoza ceny = cena(t-1)·exp(ŷ)); SARIMA/SARIMAX modelują poziom ceny osobno dla każdego produktu.

## Porównanie modeli M0 → M4

| Model | Metoda | Dane | RMSE | śr. RMSE produktu | MAE | MAPE [%] |
|---|---|---|---|---|---|---|
| M0 | Ostatnia znana cena | Cena z miesiąca t-1 | 0,2621 | 0,1904 | 0,1401 | 1,82 |
| M1 | Regresja liniowa | Historia cen żywności | 0,2379 | 0,1845 | 0,1389 | 1,74 |
| M2 | Regresja liniowa | Historia cen żywności + cechy paliwowe | 0,3422 | 0,2625 | 0,1955 | 2,34 |
| M3 | SARIMA(1,1,1)(1,0,0)[12] | Historia cen żywności | 0,2191 | 0,1669 | 0,1250 | 1,62 |
| M4 | SARIMAX(1,1,1)(1,0,0)[12] | Historia cen żywności + zmiany cen ON | 0,2622 | 0,1944 | 0,1477 | 1,88 |

Najniższe RMSE: **M3 (SARIMA)**.

### Przydatność cech paliwowych

| Rodzina | Bez paliw | Z paliwami | RMSE bez | RMSE z | Zmiana | Produkty z poprawą |
|---|---|---|---|---|---|---|
| Regresja | M1 | M2 | 0,2379 | 0,3189 | +34.0% | 1/15 |
| SARIMA → SARIMAX | M3 | M4 | 0,2191 | 0,2622 | +19.7% | 3/15 |

## Eksperymenty

| Nr | Eksperyment | Metryka | Wariant A | Wariant B | Zmiana | Werdykt |
|---|---|---|---|---|---|---|
| E1 | Analiza harmoniczna | RMSE | 0,3422 | 0,3654 | +6,79% | Hipoteza odrzucona |
| E2 | Sezonowość w SARIMAX | RMSE | 0,3228 | 0,2622 | -18.8% | Hipoteza potwierdzona |
| E3 | Regresja według kategorii produktów | RMSE | 0,3422 | 0,3823 | +11,70% | Hipoteza odrzucona |
| E4 | Dobór opóźnień cen paliw | RMSE | 0,2488 | 0,3699 | +48.7% | Hipoteza odrzucona |
| E5 | Przydatność zmienności cen paliw | RMSE | 0,2575 | 0,3189 | +23.9% | Hipoteza odrzucona |

### E1 – Analiza harmoniczna (Michał)

- **Cel:** Sprawdzenie, czy cykliczne kodowanie miesiąca poprawia dokładność regresji liniowej, szczególnie w przypadku warzyw i owoców.
- **Wariant A:** Regresja M2 z numerem miesiąca (1–12)
- **Wariant B:** Regresja M2 z sin(2πm/12) i cos(2πm/12) zamiast numeru miesiąca.
- **Hipoteza:** Kodowanie harmoniczne lepiej odwzorowuje sezonowość cen żywności i zmniejsza błędy prognoz.
- **Kryterium:** Spadek RMSE o min. 5%
- **Wynik:** RMSE A = 0,3422, B = 0,3654 (+6,79%) → **Hipoteza odrzucona według przyjętego kryterium.**
- Produkty z poprawą w wariancie B: 3/15.
- Warzywa i owoce: RMSE zmniejszył się z 0,2741 do 0,2711 (−1,09%).

### E2 – Sezonowość w SARIMAX (Daniel)

- **Cel:** Sprawdzenie, czy uwzględnienie sezonowości rocznej poprawia dokładność prognoz.
- **Wariant A:** SARIMAX(1,1,1) bez sezonowości + ON
- **Wariant B:** SARIMAX(1,1,1)(1,0,0)[12] + ON
- **Hipoteza:** Komponent sezonowy o okresie 12 miesięcy zmniejszy błędy prognoz cen żywności.
- **Kryterium:** Spadek RMSE o min. 5%
- **Wynik:** RMSE A = 0,3228, B = 0,2622 (-18.8%) → **Hipoteza potwierdzona**.
- Produkty z poprawą w wariancie B: 9/15.

### E3 – Regresja według kategorii produktów (Remek)

- **Cel:** Sprawdzenie wpływu podziału produktów na kategorie na dokładność prognoz cen żywności.
- **Wariant A:** Jeden wspólny model regresji logarytmicznej dla wszystkich 15 produktów (M2).
- **Wariant B:** Oddzielne modele regresji logarytmicznej dla każdej z 7 kategorii produktów.
- **Hipoteza:** Trenowanie oddzielnych modeli regresji logarytmicznej dla poszczególnych kategorii produktów poprawia dokładność prognoz w porównaniu z jednym modelem regresji trenowanym na wszystkich produktach.
- **Kryterium:** Zmniejszenie RMSE o minimum 5% względem modelu ogólnego M2.
- **Wynik:** RMSE A = 0,3422, B = 0,3823 (+11,70%) → **Hipoteza odrzucona**.

### E4 – Dobór opóźnień cen paliw (do ustalenia)

- **Cel:** Sprawdzenie, czy dostosowanie opóźnień czasowych cen paliw poprawia dokładność prognoz.
- **Wariant A:** Regresja M1 + zmiana ceny ON z opóźnieniem 1 miesiąca
- **Wariant B:** Regresja M1 + zmiana ceny paliwa (ON/Pb95) z opóźnieniem 1–12 dobranym na zbiorze train (max |r|)
- **Hipoteza:** Opóźnienia dobrane indywidualnie dla produktów lepiej wykorzystają informację o cenach paliw.
- **Kryterium:** Spadek RMSE o min. 5%
- **Wynik:** RMSE A = 0,2488, B = 0,3699 (+48.7%) → **Hipoteza odrzucona**.
- Produkty z poprawą w wariancie B: 3/15.

| Produkt | Paliwo (EDA) | Lag (EDA) | Paliwo (train) | Lag (train) | r (train) |
|---|---|---|---|---|---|
| Cukier | ONEkodiesel | 5 | ONEkodiesel | 5 | 0,648 |
| Ziemniaki | ONEkodiesel | 3 | ONEkodiesel | 3 | 0,286 |
| Cebula | Pb95 | 12 | Pb95 | 12 | 0,478 |
| Koszyk (suma) | ONEkodiesel | 6 | ONEkodiesel | 6 | 0,429 |

### E5 – Przydatność zmienności cen paliw (zespół)

- **Cel:** Sprawdzenie, czy 3-miesięczna zmienność cen paliw wnosi informację ponad samą zmianę ceny.
- **Wariant A:** Regresja: żywność + zmiany cen paliw (bez zmienności)
- **Wariant B:** Regresja: żywność + zmiany cen paliw + zmienność 3M
- **Hipoteza:** Niepewność cen paliw (zmienność) przekłada się na ceny żywności i poprawi prognozy.
- **Kryterium:** Spadek RMSE o min. 5%
- **Wynik:** RMSE A = 0,2575, B = 0,3189 (+23.9%) → **Hipoteza odrzucona**.
- Produkty z poprawą w wariancie B: 1/15.

## Prognoza kosztu koszyka 11.2026 – 12.2027 (SARIMAX, M4)

Założenie: cena ON w 10.2026 = 7,127 zł/l, od 11.2026 stały trend miesięczny ceny ON zgodny ze scenariuszem.

| Scenariusz | Koszyk 11.2026 | Koszyk 12.2027 | 95% PI (12.2027) |
|---|---|---|---|
| ON bez zmian | 167,05 zł | 164,50 zł | 127,91 – 201,09 zł |
| ON −2% m/m | 167,05 zł | 164,51 zł | 127,92 – 201,10 zł |
| ON +2% m/m | 167,05 zł | 164,49 zł | 127,90 – 201,07 zł |

## Ograniczenia

- Okres testowy (2025–2026) jest spokojniejszy niż okres treningowy z szokiem cenowym 2022 r. – cechy dopasowane do 2022 r. mogą się przeuczać.
- Korelacje opóźnień nie są dowodem zależności przyczynowej.
- Prognozy są warunkowe względem przyjętego scenariusza ceny ON; przedział dla koszyka (suma przedziałów produktów) jest szacunkiem ostrożnym.
