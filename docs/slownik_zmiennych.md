| Nazwa kolumny  | Typ      | Opis                                                 | Wartości / jednostka         | Źródło    |
| -------------- | -------- | ---------------------------------------------------- | ---------------------------- | --------- |
| productName	 | string   | Typ paliwa                                           | 5 unikalnych wartości        | Orlen API |
| effectiveDate  | datetime | Data obowiązywania ceny                              | YYYY-MM-DDT00:00:01          | Orlen API |
| publishFrom	 | datetime | Data publikacji                                      | YYYY-MM-DDT00:00:00          | Orlen API |
| value	         | float    | Cena	                                               | > 0                          | Orlen API |
| locationName	 | string   | Nazwa województwa	                                   | null                         | Orlen API |
| locationSymbol | string   | Symbol województwa                                   | null                         | Orlen API |
| unit       	 | string   | Jednostka                                            | PLN/m3                       | Orlen API |
| productId	     | int      | Identyfikator typu                                   | 41-44, 46                    | Orlen API |
| id-pozycja	 | int      | Identyfikator produktu                               | > 0                          | GUS API   |
| symbol	     | int      | Symbol przypisany do danej pozycji                   | 1 - 24                       | GUS API   |
| nazwa-pozycja	 | string   | Nazwa artykułu oraz ilość/waga                       | nazwa + ilość/waga/pojemność | GUS API   |
| wartosc	     | float    | Cena produktu                                        | zł                           | GUS API   |
| precyzja	     | int      | Liczba miejsc dziesiętnych dla wartości              | 2                            | GUS API   |
| id-daty	     | year     | Rok przypisany obserwacji                            | 2019 - 2026                  | GUS API   |
| id-okres	     | int      | Identyfikator danego miesiąca obserwacji             | 247 - 258                    | GUS API   |
| id-pozycja1    | int      | Identyfikator pozycji w strukturze GUS               | 33617                        | GUS API   |
| id-wymiar      | int      | Identyfikator wymiaru przypisany dla produktu        | 566                          | GUS API   |
| nazwa-wymiar   | string   | Nazwa kategorii                                      | Towary żywnościowe           | GUS API   |
| id-zmienna     | int      | Identyfikator zmiennej której dotyczą dane           | 303                          | GUS API   |
| id-przekroj    | int      | Numer przekroju danych                               | 740                          | GUS API   |
| data-poczatku  | date     | Data początku obowiązywania pozycji w strukturze GUS | 1.01.2010                    | GUS API   |
| data-konca     | date     | Data końca obowiązywania pozycji w strukturze GUS    | 31.12.9999                   | GUS API   |

## Dane przetworzone i cechy modeli (`data/processed/`)

Pliki generuje `python -m src.pipeline.run_all`. Separator `;`, przecinek dziesiętny, kodowanie UTF-8 z BOM.

| Nazwa kolumny | Typ | Opis | Wartości / jednostka | Plik / uzasadnienie |
| --- | --- | --- | --- | --- |
| data | date | Pierwszy dzień miesiąca obserwacji | YYYY-MM-01, 2019-01 – 2026-10 | wszystkie pliki |
| rok, miesiac | int | Rok i numer miesiąca | 2019–2026, 1–12 | wszystkie pliki |
| productName | string | Rodzaj paliwa (po wykluczeniu ONArctic2, OnEkoterm) | ONEkodiesel, Pb95, Pb98 | paliwa_*.csv |
| cena_za_litr | float | Cena hurtowa netto (value / 1000) – w plikach miesięcznych mediana | PLN/l | paliwa_*.csv |
| Produkt | string | Pełna nazwa produktu GUS z jednostką | 15 produktów koszyka | zywnosc_*.csv, cechy_model.csv |
| nazwa_krotka | string | Skrócona nazwa produktu do wykresów | np. „Chleb” | zywnosc_ceny_miesieczne.csv |
| kategoria | string | Grupa produktów | 7 kategorii | umożliwia agregację i modele per kategoria (E3) |
| cena | float | Średnia cena detaliczna GUS | zł | zmienna docelowa (poziom) |
| outlier_iqr | bool | Flaga wartości odstającej (reguła 1,5·IQR w obrębie produktu/paliwa) | True/False | outliery oznaczane, nie usuwane |
| miesiac_sin, miesiac_cos | float | Kodowanie harmoniczne miesiąca: sin/cos(2π·m/12) | −1 … 1 | eksperyment E1 (sezonowość jako cykl) |
| cena_lag_1, cena_lag_12 | float | Cena produktu sprzed 1 / 12 miesięcy | zł | ciągłość cen i sezonowość roczna |
| zmiana_lag_1 | float | Zmiana ceny produktu m/m znana w t−1 | % | krótkookresowa dynamika |
| zmiana_rr_lag_1 | float | Zmiana ceny r/r znana w t−1 (cena t−1 vs t−13) | % | trend roczny |
| sezon_lag_12 | float | Zmiana m/m sprzed roku (t−12 vs t−13) | % | wzorzec sezonowy z poprzedniego roku |
| cel_log_zmiana | float | ln(cena_t / cena_{t−1}) | – | zmienna docelowa regresji M1/M2 (prognoza ceny = cena_lag_1·exp(ŷ)) |
| {paliwo}_zmiana_lag_k | float | Zmiana mediany ceny paliwa m/m opóźniona o k = 1…12 miesięcy | % | hipoteza wpływu paliw z opóźnieniem (E4) |
| {paliwo}_zmiennosc_3m_lag_1 | float | Odchylenie std. zmian ceny paliwa z 3 miesięcy, opóźnione o 1 | p.p. | niepewność cen paliw (E5) |
| kat_*, prod_* | int | Kodowanie one-hot kategorii i produktu | 0/1 | cechy_model_encoded.csv |
