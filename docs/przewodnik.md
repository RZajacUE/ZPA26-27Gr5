# Przewodnik po projekcie – od pytania do wyniku

Ten dokument jest dla osoby, która widzi projekt pierwszy raz i chce **zrozumieć**, co w nim się dzieje: skąd są dane, co się z nimi dzieje po drodze, jak działają modele, co pokazują eksperymenty i jak czytać aplikację. Instrukcja uruchomienia jest w [README](../README.md) – tutaj chodzi o „dlaczego” i „jak to działa”.

Czas czytania: ok. 25 minut. Najlepiej czytać z otwartą aplikacją (`npm run dev` → http://localhost:5173/#modele).

---

## Spis treści

1. [Pytanie badawcze w jednym akapicie](#1-pytanie-badawcze-w-jednym-akapicie)
2. [Mapa projektu – co gdzie leży](#2-mapa-projektu--co-gdzie-leży)
3. [Podróż jednej liczby: cukier w marcu 2025](#3-podróż-jednej-liczby-cukier-w-marcu-2025)
4. [Etap 1 – dane surowe](#4-etap-1--dane-surowe)
5. [Etap 2 – czyszczenie i kontrola jakości](#5-etap-2--czyszczenie-i-kontrola-jakości)
6. [Etap 3 – cechy (features)](#6-etap-3--cechy-features)
7. [Etap 4 – modele M0–M4](#7-etap-4--modele-m0m4)
8. [Etap 5 – jak oceniamy modele (walk-forward, RMSE)](#8-etap-5--jak-oceniamy-modele-walk-forward-rmse)
9. [Etap 6 – eksperymenty E1–E5](#9-etap-6--eksperymenty-e1e5)
10. [Etap 7 – prognoza 2026–2027](#10-etap-7--prognoza-20262027)
11. [Jak czytać aplikację](#11-jak-czytać-aplikację)
12. [Najważniejsze wnioski i ich ograniczenia](#12-najważniejsze-wnioski-i-ich-ograniczenia)
13. [Słowniczek pojęć](#13-słowniczek-pojęć)
14. [„Chcę zmienić X” – gdzie szukać](#14-chcę-zmienić-x--gdzie-szukać)
15. [Ćwiczenia na rozgrzewkę](#15-ćwiczenia-na-rozgrzewkę)

---

## 1. Pytanie badawcze w jednym akapicie

Transport, nawozy, przetwarzanie i chłodzenie żywności zużywają paliwo. Intuicja podpowiada więc: **gdy rośnie cena paliwa, po jakimś czasie powinna rosnąć cena jedzenia**. Projekt sprawdza tę intuicję na danych z Polski 2019–2026:

- **Paliwa:** hurtowe ceny ORLEN (olej napędowy ON, benzyna Pb95 i Pb98) – notowania dzienne.
- **Żywność:** średnie ceny detaliczne GUS dla **stałego koszyka 15 produktów** (chleb, mleko, jaja, masło, cukier…) – dane miesięczne.

Pytanie praktyczne brzmi: **czy jeśli dodamy informację o cenach paliw do modelu, to lepiej przewidzimy przyszłe ceny żywności?** Jeśli tak – paliwa niosą użyteczną informację. Jeśli nie – związek jest zbyt słaby, zbyt opóźniony albo już „zawarty” w samej historii cen żywności.

Trzy hipotezy, które testujemy:

| | Hipoteza | Gdzie sprawdzana |
|---|---|---|
| H1 | Zmiany cen paliw poprawiają prognozy cen żywności | porównania M1→M2, M3→M4, eksperyment E5 |
| H2 | Paliwa działają z opóźnieniem zależnym od produktu | eksperyment E4 |
| H3 | Ceny żywności mają sezonowość roczną, którą warto modelować | eksperymenty E1, E2 |

## 2. Mapa projektu – co gdzie leży

Projekt ma trzy warstwy. Dane płyną zawsze w jednym kierunku – z lewej do prawej:

```
 POBIERANIE               PIPELINE (Python)                          PREZENTACJA (React)
 ─────────────            ─────────────────────────────────          ─────────────────────
 src/fuel_scraper.py  ─┐                                             portal ORLEN
                       ├─► data/data_raw/ ─► src/pipeline/ ─► public/data/processed/*.json ─► portal GUS
 src/eatables_scraper ─┘   (nietykalne)      run_all.py       data/processed/*.csv         portal MODELE
                                                              reports/eksperymenty/*.csv
                                                              docs/eksperymenty.md
```

Zasada, której warto się trzymać: **nic nie edytujemy ręcznie w plikach wynikowych**. Każdy plik w `data/processed/`, `public/data/processed/` i `reports/eksperymenty/` powstaje z kodu i odtwarza się jednym poleceniem `npm run pipeline`.

| Folder | Rola | Czy edytować ręcznie? |
|---|---|---|
| `data/data_raw/` | dane w postaci pobranej z API | **nie** – tylko przez skrypty pobierające |
| `src/pipeline/` | cała logika analizy | **tak** – tu pracujemy |
| `data/processed/` | dane po czyszczeniu i cechy | nie (generowane) |
| `public/data/processed/` | dane dla aplikacji (JSON) | nie (generowane) |
| `src/components/` | wygląd aplikacji | tak |
| `notebooks/` | eksploracja, rysunki, pierwsze próby | tak, ale wnioski przenosimy do `src/pipeline/` |
| `docs/` | dokumentacja | tak (oprócz `eksperymenty.md`, który jest generowany) |

## 3. Podróż jednej liczby: cukier w marcu 2025

Zanim przejdziemy przez etapy po kolei, zobaczmy całą drogę na jednym przykładzie. Wszystkie liczby poniżej pochodzą z plików w repozytorium – można je sprawdzić.

**① Dane surowe GUS** (`data/data_raw/ceny_zywnosci_gus_2019_2026.csv`) – wiersz wygląda tak (fragment):

```
id-pozycja, nazwa-pozycja,                   wartosc, id-daty, id-okres, ...
5967476,    cukier biały kryształ za 1 kg,   2.25,    2019,    247,      ...
```

`id-okres = 247` to kod GUS oznaczający styczeń (247 = styczeń … 258 = grudzień). Cena cukru w styczniu 2019: **2,25 zł**.

**② Dane surowe ORLEN** (`data/data_raw/fuel_prices.csv`):

```
productName; effectiveDate;        value;  unit ...
ONEkodiesel; 2026-11-11T00:00:00;  6681.0; ...
```

Cena jest w **złotych za metr sześcienny** (1000 litrów), więc 6681 PLN/m³ = **6,681 zł/l**.

**③ Po czyszczeniu** (`data/processed/`) – paliwa mają już jedną wartość na miesiąc (mediana dzienna), a cukier ma krótką nazwę i kategorię:

```
paliwa_mediany_miesieczne.csv:   2025-01  ONEkodiesel  5,0160 zł/l
                                 2025-02  ONEkodiesel  4,9455 zł/l
zywnosc_ceny_miesieczne.csv:     2019-01  Cukier  Pozostałe  2,25 zł
```

**④ Wiersz cech** (`data/processed/cechy_model.csv`) dla cukru w marcu 2025 – czyli „co wiedzieliśmy na koniec lutego”:

| Cecha | Wartość | Znaczenie |
|---|---|---|
| `cena` | 3,31 | to chcemy przewidzieć (prawdziwa cena w marcu) |
| `cena_lag_1` | 3,40 | cena w lutym |
| `cena_lag_12` | 5,11 | cena rok wcześniej (marzec 2024) |
| `zmiana_lag_1` | −2,30% | zmiana styczeń → luty |
| `zmiana_rr_lag_1` | −34,99% | zmiana luty 2024 → luty 2025 (cukier mocno tanieje po szoku 2023) |
| `ONEkodiesel_zmiana_lag_1` | −1,41% | zmiana ceny ON styczeń → luty (5,016 → 4,9455) |
| `cel_log_zmiana` | −0,0268 | ln(3,31 / 3,40) – to przewiduje regresja |

**⑤ Prognozy modeli** (`reports/eksperymenty/predykcje_test.csv`):

| Model | Prognoza na 03.2025 | Błąd (prognoza − 3,31) |
|---|---|---|
| M0 naiwny („będzie jak w lutym”) | 3,400 | +0,090 |
| M1 regresja bez paliw | 3,365 | +0,055 |
| M2 regresja z paliwami | 3,362 | +0,052 |
| M3 SARIMA | **3,315** | **+0,005** |
| M4 SARIMAX z ON | 3,334 | +0,024 |

**⑥ Ocena:** takich prognoz jest 330 (15 produktów × 22 miesiące testowe). Z błędów wszystkich tych prognoz liczymy RMSE dla każdego modelu i to RMSE porównujemy (sekcja 8).

**⑦ Aplikacja:** w portalu MODELE → „4. Modele M0–M4” → wykres „Prognozy 1-miesięczne w okresie testowym” wybierz z listy **Cukier** i najedź na marzec 2025 – zobaczysz dokładnie te liczby.

To jest cały projekt w pigułce. Reszta przewodnika omawia każdy krok dokładniej.

## 4. Etap 1 – dane surowe

| | ORLEN | GUS |
|---|---|---|
| Skrypt | `src/fuel_scraper.py` | `src/eatables_scraper.py` |
| Plik | `data/data_raw/fuel_prices.csv` (`;`) | `data/data_raw/ceny_zywnosci_gus_2019_2026.csv` (`,`) |
| Częstotliwość | dni robocze | miesiące |
| Zakres | 2019-01 – 2026-11 | 2019-01 – 2026-10 |
| Rozmiar | 9 715 notowań (5 paliw × 1 943 dni) | 2 256 cen (24 produkty × 94 miesiące) |
| Jednostka | PLN/m³, netto | zł za jednostkę produktu (kg, l, szt.) |

**Dlaczego dane surowe są „nietykalne”?** Bo jeśli ktoś je ręcznie poprawi, nikt już nie odtworzy wyniku. Wszystkie poprawki robi kod w `preprocessing.py`, a każda decyzja jest zapisana w `raport_jakosci.json`.

## 5. Etap 2 – czyszczenie i kontrola jakości

Plik: `src/pipeline/preprocessing.py`. Najważniejsze decyzje i ich uzasadnienie:

| Decyzja | Dlaczego |
|---|---|
| Usuwamy ONArctic2 i OnEkoterm | to paliwa sezonowe/specjalne, nie mają ciągłej historii; zostawiamy ON, Pb95, Pb98 |
| PLN/m³ → PLN/l (dzielenie przez 1000) | czytelność; cena za litr jest intuicyjna |
| Dzienne paliwa → **mediana** miesięczna | żywność jest miesięczna, więc paliwa trzeba sprowadzić do tej samej częstotliwości; mediana jest odporna na pojedyncze skoki |
| Odcinamy listopad 2026 | GUS ma dane tylko do października – porównujemy wspólny okres 2019-01 – 2026-10 (94 miesiące) |
| **Stały koszyk 15 produktów** z 7 kategorii | koszt koszyka musi zawsze dotyczyć tych samych towarów, inaczej porównanie w czasie nie ma sensu |
| Outliery (reguła 1,5·IQR) **oznaczamy, nie usuwamy** | skoki z 2022 r. to prawdziwe wydarzenia (wojna, inflacja), a nie błędy – usunięcie ich zafałszowałoby obraz |
| Brak imputacji | w cenach nie ma braków; „dziury” w notowaniach paliw to weekendy i święta – mediana miesięczna je pomija |

Po czyszczeniu pipeline **sprawdza sam siebie**: duplikaty, ceny ≤ 0, zgodność daty z rokiem i miesiącem, kompletność 94 miesięcy, a na koniec porównuje wynik z plikami z etapu EDA (`data/paliwa_mediany_miesieczne.csv`, `data/jedzenie_clean.csv`). Różnica wynosi 0 – czyli pipeline odtwarza dokładnie to, co zespół policzył wcześniej w notebookach.

Wynik: 5 808 notowań paliw + 1 410 cen żywności (15 × 94). W aplikacji: **MODELE → 3. Jakość danych**.

## 6. Etap 3 – cechy (features)

Plik: `src/pipeline/features.py`. Model nie „widzi” wykresu – widzi tabelę, w której każdy wiersz to *produkt × miesiąc*, a kolumny to liczby opisujące sytuację **przed** tym miesiącem.

**Złota zasada: żadna cecha nie może zawierać informacji z miesiąca, który przewidujemy.** Dlatego wszystko ma przyrostek `_lag_k` – wartość sprzed k miesięcy. Gdybyśmy użyli ceny paliwa z tego samego miesiąca, model „podglądałby przyszłość” (tzw. wyciek danych – *data leakage*), a wyniki byłyby zbyt optymistyczne.

Grupy cech:

| Grupa | Przykłady | Po co |
|---|---|---|
| Kalendarz | `miesiac`, `miesiac_sin`, `miesiac_cos` | sezonowość (np. warzywa tanieją latem) |
| Historia ceny | `cena_lag_1`, `cena_lag_12`, `zmiana_lag_1`, `zmiana_rr_lag_1`, `sezon_lag_12` | ceny mają „pamięć” – najlepszą wskazówką na jutro jest dziś |
| Paliwa | `ONEkodiesel_zmiana_lag_1 … _lag_12`, `Pb95_…`, `…_zmiennosc_3m_lag_1` | testowana hipoteza: czy zmiany paliw sprzed k miesięcy coś mówią |
| Identyfikacja | `prod_*`, `kat_*` (one-hot) | żeby wspólny model wiedział, o którym produkcie mówi |

**Dlaczego sin/cos miesiąca?** Liczba `miesiac` mówi modelowi, że grudzień (12) jest „daleko” od stycznia (1), choć w rzeczywistości to sąsiednie miesiące. Para (sin, cos) układa miesiące na okręgu, więc grudzień i styczeń są blisko. To dokładnie testuje eksperyment E1.

**Dlaczego regresja przewiduje zmianę, a nie cenę?** Produkty mają bardzo różne ceny (cukier ~3 zł, szynka ~40 zł). Wspólny model przewidujący poziom ceny skupiałby się na drogich produktach. Logarytm zmiany `ln(cena_t / cena_{t−1})` jest porównywalny między produktami (−0,027 ≈ −2,7%), a prognozę ceny odtwarzamy wzorem `cena_lag_1 × exp(prognoza_zmiany)`.

Pełny opis każdej kolumny: [`docs/slownik_zmiennych.md`](slownik_zmiennych.md).

## 7. Etap 4 – modele M0–M4

Plik: `src/pipeline/models.py`. Modele są ułożone **parami**, żeby izolować jeden czynnik – paliwa:

```
                bez paliw          z paliwami
regresja   →    M1          vs     M2
SARIMA     →    M3          vs     M4
punkt odniesienia: M0 (naiwny)
```

| Model | Jak działa – po ludzku |
|---|---|
| **M0 naiwny** | „W przyszłym miesiącu cena będzie taka jak teraz.” Brzmi głupio, ale przy cenach detalicznych jest zaskakująco trudny do pobicia. Każdy model musi być lepszy od M0, inaczej nie ma sensu. |
| **M1 regresja** | Jeden model liniowy dla wszystkich 15 produktów: przewiduje zmianę ceny z cech historii ceny i kalendarza. Cechy są standaryzowane (`StandardScaler`) – dopasowanie skalera tylko na danych treningowych. |
| **M2 regresja + paliwa** | M1 + zmiany cen paliw z opóźnieniem i ich zmienność. |
| **M3 SARIMA(1,1,1)(1,0,0)[12]** | Osobny model szeregu czasowego dla każdego produktu. Patrzy na własną historię: poprzednią zmianę (AR), poprzedni błąd (MA), różnicowanie (I – modeluje zmiany, nie poziomy) i zależność od tego samego miesiąca rok wcześniej (część sezonowa `[12]`). |
| **M4 SARIMAX** | M3 + zmienne zewnętrzne (X = *exogenous*): zmiana ceny ON z poprzedniego miesiąca i jej zmienność 3-miesięczna. |

Jeśli M2 < M1 albo M4 < M3 (niższy błąd), to paliwa pomagają. Jeśli jest odwrotnie – dodanie paliw wprowadza więcej szumu niż informacji.

## 8. Etap 5 – jak oceniamy modele (walk-forward, RMSE)

To najważniejsza część metodologii, bo od niej zależy, czy wynikom można wierzyć.

**Podział w czasie, nie losowy.** W danych czasowych nie wolno losować obserwacji do zbioru testowego – model uczyłby się na marcu 2026, żeby „przewidzieć” luty 2025. Dlatego:

```
2019-01 ──────────── TRENING ──────────── 2024-12 │ 2025-01 ──── TEST ──── 2026-10
                                                   │   (22 miesiące × 15 produktów = 330 prognoz)
```

**Walk-forward z horyzontem 1 miesiąc.** Parametry modelu uczymy raz na danych do 12.2024. Potem idziemy miesiąc po miesiącu przez okres testowy: prognoza na marzec 2025 używa wyłącznie danych do lutego 2025, prognoza na kwiecień – danych do marca itd. To naśladuje sytuację prawdziwego analityka, który co miesiąc robi prognozę na następny miesiąc.

**Ten sam protokół dla wszystkich.** Wszystkie modele i oba warianty każdego eksperymentu są oceniane na **tych samych 330 prognozach**. Tylko wtedy porównanie jest uczciwe.

**Metryki:**

| Metryka | Wzór (słownie) | Jak czytać |
|---|---|---|
| **RMSE** (główna) | pierwiastek ze średniej kwadratów błędów | „typowy błąd w zł”, mocniej karze duże pomyłki |
| MAE | średnia wartość bezwzględna błędu | „przeciętna pomyłka w zł” |
| MAPE | średni błąd procentowy | porównywalny między tanimi i drogimi produktami |

**Kryterium sukcesu (ustalone przed liczeniem):** wariant B jest lepszy od A, jeśli obniża RMSE o **co najmniej 5%**. Próg chroni przed ogłaszaniem „sukcesu” z powodu przypadkowych różnic rzędu 1–2%. Wartość jest w `src/pipeline/config.py` (`SUCCESS_THRESHOLD_PCT`).

**Wyniki modeli:**

| Model | RMSE [zł] | vs M0 |
|---|---|---|
| M0 naiwny | 0,262 | – |
| M1 regresja | 0,238 | −9% |
| M2 regresja + paliwa | 0,319 | +22% |
| **M3 SARIMA** | **0,219** | **−16%** (najlepszy) |
| M4 SARIMAX + ON | 0,262 | 0% |

Dodanie paliw: M1→M2 **+34%** RMSE, M3→M4 **+20%** RMSE – w obu rodzinach paliwa *pogarszają* prognozę.

## 9. Etap 6 – eksperymenty E1–E5

Plik: `src/pipeline/experiments.py`. Każdy eksperyment ma tę samą strukturę – **hipoteza → warunki A i B → pomiar → wniosek** – i różni się między wariantami tylko jedną rzeczą.

| | Pytanie | Wariant A | Wariant B | Zmiana RMSE | Werdykt |
|---|---|---|---|---|---|
| E1 | Czy kodowanie miesiąca na okręgu (sin/cos) pomaga? | numer miesiąca | sin/cos miesiąca | +3,7% | odrzucona |
| E2 | Czy sezonowość roczna w SARIMAX pomaga? | SARIMAX bez sezonowości | z sezonowością 12 mies. | **−18,8%** | **potwierdzona** |
| E3 | Czy osobny model dla każdej kategorii jest lepszy? | jeden wspólny model | 7 modeli kategorii | +7,1% | odrzucona |
| E4 | Czy dobór opóźnienia paliwa dla każdego produktu pomaga? | ON z opóźnieniem 1 mies. | opóźnienie 1–12 i paliwo dobrane na treningu | +48,7% | odrzucona |
| E5 | Czy zmienność cen paliw coś wnosi? | zmiany cen paliw | zmiany + zmienność 3M | +23,9% | odrzucona |

Jak to rozumieć:

- **E2 (potwierdzona):** ceny żywności mają wyraźny rytm roczny (warzywa, owoce, jaja). Model, który wie, że „w marcu zwykle dzieje się to, co w marcu rok temu”, myli się o prawie 1/5 mniej. To potwierdza **H3**.
- **E1 (odrzucona):** sezonowość jest ważna, ale regresja liniowa z sin/cos jest za prosta, żeby ją dobrze uchwycić – SARIMA robi to lepiej.
- **E3 (odrzucona):** osobne modele dla kategorii mają mniej danych do nauki (kategorie „Jaja” i „Owoce” to po jednym produkcie), więc się przeuczają.
- **E4 (odrzucona, ale ciekawa):** dobór opóźnień wyłącznie na zbiorze treningowym wskazał **te same opóźnienia, które zespół zauważył w EDA** (cukier – ON sprzed 5 mies., ziemniaki – ON sprzed 3 mies., cebula – Pb95 sprzed 12 mies., koszyk – ON sprzed 6 mies.). Związek więc *istniał* w danych treningowych – ale opierał się głównie na szoku 2022 r. i nie powtórzył się w latach 2025–2026. To klasyczny przykład korelacji, która nie przenosi się na przyszłość.
- **E5 (odrzucona):** więcej cech paliwowych = więcej szumu.

Ważne: w E4 opóźnienia wybieramy **tylko na zbiorze treningowym**. Gdybyśmy wzięli opóźnienia z EDA liczonej na całej próbie (łącznie z 2025–2026), wynik testu byłby zawyżony – wybór cechy „podejrzałby” dane testowe.

Szczegóły (wyniki per produkt i kategoria): [`docs/eksperymenty.md`](eksperymenty.md) oraz aplikacja → **MODELE → 5. Eksperymenty**.

## 10. Etap 7 – prognoza 2026–2027

Plik: `src/pipeline/forecast.py`. Model SARIMAX jest dopasowany do **całej** historii (2019–2026), a potem prognozuje 14 miesięcy naprzód (11.2026 – 12.2027) dla każdego produktu. Suma 15 prognoz = koszt koszyka.

Ponieważ przyszłych cen paliw nie znamy, liczymy **trzy scenariusze** ceny ON: bez zmian, −2% miesięcznie, +2% miesięcznie.

| | Wartość |
|---|---|
| Koszt koszyka 10.2026 (ostatnia obserwacja) | 167,77 zł |
| Prognoza 12.2027 (ON bez zmian) | 164,50 zł |
| 95% przedział predykcji | 127,91 – 201,09 zł |
| Różnica między scenariuszami ON | ~0,02 zł |

Dwie rzeczy, które trzeba umieć wytłumaczyć:

1. **Dlaczego scenariusze paliwowe dają prawie to samo?** Bo model nauczył się, że współczynniki przy cenach ON są bliskie zera (istotne statystycznie tylko dla mleka). To spójne z wynikami walidacji: paliwa niewiele wnoszą do prognozy. Współczynniki widać w aplikacji w tabeli „Współczynniki cech ON w SARIMAX”.
2. **Dlaczego przedział jest tak szeroki?** Każdy miesiąc prognozy dokłada niepewności, a przedział koszyka to suma przedziałów 15 produktów (szacunek ostrożny – zakłada, że błędy wszystkich produktów idą w tę samą stronę). Prognozę punktową trzeba więc czytać razem z przedziałem.

## 11. Jak czytać aplikację

Aplikacja ma trzy portale (przełącznik na środku nagłówka):

| Portal | Dla kogo | Co pokazuje |
|---|---|---|
| **ORLEN** | ktoś, kto chce przejrzeć ceny paliw | tabela notowań z filtrami, wykresy historii, wydarzenia rynkowe |
| **GUS** | ktoś, kto chce przejrzeć koszyk | ceny 15 produktów, koszt koszyka, siła nabywcza, prognoza SARIMAX |
| **MODELE** | ktoś, kto chce zrozumieć wyniki | cała analiza z tego przewodnika, krok po kroku |

**Proponowana ścieżka po portalu MODELE:**

1. **Przegląd** – przeczytaj hipotezy i kryterium sukcesu. Kafelek „Eksperymenty 1/5” to szybka odpowiedź.
2. **Dane → „Koszyk żywności vs ceny paliw”** – wszystkie trzy linie startują od 100 w styczniu 2019. Paliwa skaczą mocno w 2022 r. i spadają; koszyk rośnie wolniej, ale **nie spada**. Już tu widać, że związek nie jest prosty.
3. **Dane → „Indeksy cen według kategorii”** – kliknij kategorię, żeby ją ukryć, albo kliknij ją dwa razy, żeby zostawić tylko ją. Porównaj np. same „Warzywa” (wyraźna sezonowość) z „Produktami zbożowymi” (gładki wzrost).
4. **Modele → „Błąd prognozy według modelu”** – słupki niżej niż przerywana linia M0 oznaczają model lepszy od naiwnego.
5. **Modele → „Prognozy 1-miesięczne”** – wybierz produkt i włączaj/wyłączaj modele. Porównaj M3 (żółty) z M4 (różowy).
6. **Eksperymenty** – wykres zbiorczy: słupek poniżej linii −5% = hipoteza potwierdzona. Potem zakładki E1–E5.
7. **Prognoza** – zmieniaj scenariusz ON i zobacz, że linia prawie się nie rusza. Ukryj pasmo przedziału, aby zobaczyć różnice w większej skali.
8. **Wnioski** – podsumowanie generowane z aktualnych wyników.

**Elementy wspólne wykresów:**
- **Przycisk „i”** obok tytułu każdej karty – wyjaśnia, dlaczego wykres jest w analizie, jak uzyskaliśmy dane, co zmienia w analizie i jaki wniosek z niego płynie. Najechanie pokazuje podgląd, kliknięcie przypina okienko (zostaje otwarte, dopóki nie klikniesz „i” ponownie). To najszybszy sposób, żeby zrozumieć każdy wykres bez czytania tego przewodnika.
- **Przełączniki serii** (kolorowe „pigułki” nad wykresem) – kliknięcie ukrywa/pokazuje linię, dwuklik zostawia tylko ją, „Pokaż wszystkie” przywraca. Oś Y dopasowuje się do widocznych serii.
- **Wykres / Tabela** – każdy ważny wykres ma widok tabeli z dokładnymi liczbami.
- **Najechanie kursorem** pokazuje wartości dla danego miesiąca.
- **Kolory** są przypisane na stałe do modelu/serii (M3 jest zawsze żółty), więc nie zmieniają się po ukryciu innych linii. Kolor niebieski = lepiej/spadek, czerwony = gorzej/wzrost.

## 12. Najważniejsze wnioski i ich ograniczenia

**Wnioski:**
1. Najlepiej prognozuje **SARIMA bez paliw (M3)** – 16% mniejszy błąd niż model naiwny.
2. **Ceny paliw nie poprawiają prognoz** cen żywności na miesiąc naprzód (H1 odrzucona). Dodanie ich pogarsza wynik o 20–34%.
3. **Sezonowość roczna jest ważna** (E2, −18,8%) – H3 potwierdzona dla SARIMAX.
4. Opóźnione korelacje paliwa → żywność **istnieją w historii** (te same opóźnienia w EDA i na zbiorze treningowym), ale **nie przenoszą się na przyszłość** (H2 – brak potwierdzenia predykcyjnego).
5. Koszyk podrożał o ~53% od stycznia 2019 r.; prognoza do końca 2027 r. to lekki spadek do ~164,5 zł.

**Ograniczenia (warto o nich mówić na prezentacji):**
- To **ceny hurtowe** paliw, a nie detaliczne ani koszty transportu – związek z ceną żywności jest pośredni.
- 94 miesiące to mało dla modeli sezonowych; okres zawiera wyjątkowe szoki (pandemia, wojna, inflacja 2022–2023), które dominują w danych treningowych.
- Brak brania pod uwagę innych czynników: kursu walut, cen energii, płac, VAT na żywność (stawka 0% od lutego 2022 do marca 2024), pogody.
- Horyzont 1 miesiąc – paliwa mogą mieć większe znaczenie w dłuższych horyzontach, czego nie testowaliśmy.
- „Nie poprawia prognozy” ≠ „nie ma wpływu”. Wpływ może istnieć, ale być już zawarty w historii samej ceny żywności.

## 13. Słowniczek pojęć

| Pojęcie | Wyjaśnienie |
|---|---|
| **Lag / opóźnienie** | wartość z przeszłości; `lag_3` = sprzed 3 miesięcy |
| **Mediana** | wartość środkowa; odporna na pojedyncze skrajne notowania |
| **IQR, outlier** | rozstęp ćwiartkowy; wartość dalej niż 1,5·IQR od kwartyli uznajemy za odstającą |
| **Indeks (2019-01 = 100)** | cena podzielona przez cenę ze stycznia 2019 × 100; pozwala porównać na jednej osi rzeczy w różnych jednostkach |
| **Wyciek danych (data leakage)** | sytuacja, w której model korzysta z informacji niedostępnej w momencie prognozy – daje fałszywie dobre wyniki |
| **Walk-forward** | ocena modelu krok po kroku w czasie, zawsze tylko na danych z przeszłości |
| **RMSE / MAE / MAPE** | miary błędu prognozy (patrz sekcja 8) |
| **One-hot** | zamiana kategorii (np. produktu) na kolumny 0/1 |
| **Standaryzacja** | przeskalowanie cechy do średniej 0 i odchylenia 1 |
| **SARIMA** | model szeregu czasowego: AR (zależność od poprzednich wartości), I (różnicowanie), MA (zależność od poprzednich błędów), S (sezonowość) |
| **SARIMAX** | SARIMA + zmienne zewnętrzne (tu: ceny ON) |
| **Przedział predykcji 95%** | zakres, w którym przyszła wartość powinna się znaleźć z prawdopodobieństwem 95% |
| **p-wartość** | jeśli < 0,05, współczynnik uznajemy za istotnie różny od zera |

## 14. „Chcę zmienić X” – gdzie szukać

| Chcę… | Plik |
|---|---|
| zmienić okres treningowy/testowy, próg sukcesu, skład koszyka | `src/pipeline/config.py` |
| dodać nową cechę | `src/pipeline/features.py` (+ opis w `docs/slownik_zmiennych.md`) |
| zmienić parametry SARIMA lub dodać model | `src/pipeline/models.py` |
| dodać eksperyment E6 | `src/pipeline/experiments.py` – instrukcja w README, sekcja „Jak dodać nowy eksperyment” |
| zmienić scenariusze prognozy | `FUEL_SCENARIOS` w `config.py`, logika w `forecast.py` |
| dodać pole do danych aplikacji | `src/pipeline/export.py` |
| zmienić wygląd portalu MODELE | `src/components/research/` (`DataSections.jsx`, `ModelSections.jsx`, `research.css`) |
| zmienić teksty wyjaśnień „i” przy wykresach | `src/components/research/chartInfo.js` (prop `info` komponentu `Card`) |
| dodać przełączniki serii do nowego wykresu | `useSeriesToggle` (`src/components/research/useSeriesToggle.js`) + `<SeriesToggle>` z `ui.jsx` |
| zmienić sposób rysowania wykresów | `src/components/charts/RechartsComponents.jsx` |
| zmienić portal GUS | `src/components/Gus*.jsx`, dane: `src/services/processedData.js` |
| pobrać nowsze dane | `src/fuel_scraper.py`, `src/eatables_scraper.py`, potem `END_MONTH` w `config.py` |

Po każdej zmianie w `src/pipeline/` uruchom `npm run pipeline` i odśwież aplikację.

## 15. Ćwiczenia na rozgrzewkę

Najlepszy sposób, żeby zrozumieć projekt, to coś w nim zmienić i zobaczyć efekt.

1. **Sprawdź przykład z sekcji 3.** W aplikacji (Modele → Prognozy 1-miesięczne → Cukier) znajdź marzec 2025 i porównaj prognozy M0 i M3 z tabelą w przewodniku.
2. **Zmień próg sukcesu.** W `config.py` ustaw `SUCCESS_THRESHOLD_PCT = 20`, uruchom `npm run pipeline`. Czy E2 nadal jest potwierdzony? (Przywróć 5.)
3. **Przesuń podział train/test.** Ustaw `TRAIN_END` na koniec 2023 r. i `TEST_START` na styczeń 2024. Czy paliwa zaczynają pomagać, gdy okres testowy jest bliżej szoku 2022 r.?
4. **Usuń sezonowość z M3.** W `config.py` ustaw `SARIMA_SEASONAL_ORDER = (0, 0, 0, 0)` i zobacz, jak zmienia się RMSE – to powinno przypominać wynik E2.
5. **Przeczytaj jeden eksperyment w kodzie.** Otwórz `experiments.py`, znajdź E1 i prześledź, czym różnią się wywołania dla wariantu A i B (podpowiedź: listą cech).

Jeśli po tych ćwiczeniach umiesz wyjaśnić, dlaczego M0 jest ważny, czym jest walk-forward i dlaczego E4 „znalazł” opóźnienia, ale nie poprawił prognoz – rozumiesz projekt.
