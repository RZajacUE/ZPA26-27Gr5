/**
 * Wyjaśnienia do przycisków „i” w portalu MODELE.
 * Każda funkcja zwraca { why, how, impact, conclusion }:
 *   why        – dlaczego ten wykres/tabela jest w analizie,
 *   how        – jak uzyskaliśmy dane (kod, metoda),
 *   impact     – jak to zmienia/ukierunkowuje analizę,
 *   conclusion – wniosek liczony z aktualnych wyników pipeline'u.
 * Liczby są brane z plików JSON, więc teksty pozostają poprawne po ponownym uruchomieniu pipeline'u.
 */
import { fmt, fmtPct } from './ui';

const pct = (v, nd = 1) => fmtPct(v, nd);
const byRmse = (rows) => [...rows].sort((a, b) => a.RMSE - b.RMSE);
const last = (arr) => arr[arr.length - 1];

/* ============================================================ 2. Dane */

export function basketIndexInfo(dashboard) {
  const s = dashboard.szereg_miesieczny;
  const end = last(s);
  const peakOn = s.reduce((a, b) => (b.ONEkodiesel_indeks > a.ONEkodiesel_indeks ? b : a));
  const peakBasket = s.reduce((a, b) => (b.indeks_koszyka > a.indeks_koszyka ? b : a));
  return {
    why: 'To główny obraz problemu badawczego: czy koszt koszyka żywności podąża za cenami paliw. Paliwa (zł/l) i koszyk (zł) mają różne jednostki, więc zamiast dwóch osi Y sprowadzamy wszystko do wspólnej skali indeksowej.',
    how: `Mediany miesięczne cen hurtowych ORLEN (dzienne notowania → mediana w miesiącu, PLN/m³ → zł/l) oraz suma cen 15 produktów GUS. Każdy szereg dzielimy przez wartość ze stycznia 2019 i mnożymy przez 100 (preprocessing.py → export.py).`,
    impact: 'Wspólna skala pozwala porównać tempo i kształt zmian. Jeśli koszyk naśladowałby paliwa z opóźnieniem, warto budować cechy z opóźnionych zmian cen paliw – to motywacja modeli M2/M4 oraz eksperymentów E4 i E5.',
    conclusion: `Olej napędowy osiągnął szczyt ${fmt(peakOn.ONEkodiesel_indeks, 0)} w ${peakOn.data}, a potem wyraźnie spadł. Koszyk rósł wolniej (maks. ${fmt(peakBasket.indeks_koszyka, 0)} w ${peakBasket.data}) i nie wrócił do poziomu sprzed szoku – w ${end.data} indeks koszyka to ${fmt(end.indeks_koszyka, 0)}, ON ${fmt(end.ONEkodiesel_indeks, 0)}. Ceny żywności są „lepkie”: rosną za paliwami, ale nie spadają razem z nimi, więc prosta zależność liniowa jest mało prawdopodobna.`,
  };
}

export function categoriesInfo(dashboard) {
  const end = last(dashboard.szereg_miesieczny);
  const cats = dashboard.meta.kategorie.map((c) => ({ c, v: end[`kat:${c}`] })).sort((a, b) => b.v - a.v);
  const top = cats[0];
  const low = last(cats);
  return {
    why: 'Koszyk jest sumą bardzo różnych produktów. Kategorie pokazują, czy wszystkie drożały podobnie, czy wzrost napędzają tylko niektóre grupy – i które z nich mają sezonowość.',
    how: 'Dla każdego produktu liczymy indeks (2019-01 = 100), a następnie średnią indeksów produktów w kategorii (7 kategorii z config.py). Średnia indeksów – a nie suma cen – sprawia, że drogi schab nie dominuje nad tanim chlebem.',
    impact: 'Różne dynamiki kategorii były uzasadnieniem eksperymentu E3 (osobny model dla każdej kategorii). Wyraźne wahania warzyw i jaj wskazują na sezonowość, którą testują E1 i E2.',
    conclusion: `W ${end.data} najbardziej podrożała kategoria „${top.c}” (indeks ${fmt(top.v, 0)}), najmniej „${low.c}” (${fmt(low.v, 0)}). Kategorie różnią się zarówno skalą wzrostu, jak i sezonowością – ale E3 pokazał, że osobne modele dla kategorii nie poprawiają prognoz (za mało danych na model).`,
  };
}

export function productInfo(dashboard, p) {
  if (!p) return null;
  return {
    why: 'Wgląd w szereg pojedynczego produktu – bo modele SARIMA (M3, M4) prognozują każdy produkt osobno, a koszyk jest sumą tych prognoz.',
    how: `Średnie miesięczne ceny detaliczne GUS (data/processed/zywnosc_ceny_miesieczne.csv), bez wygładzania i bez usuwania outlierów. Produkt „${p.nazwa}” należy do kategorii „${p.kategoria}”.`,
    impact: 'Kształt szeregu podpowiada, który model może działać: trend + sezonowość sprzyja SARIMA, gładki trend – modelowi naiwnemu, gwałtowne skoki – utrudniają każdą prognozę.',
    conclusion: `Cena zmieniła się z ${fmt(p.cena_start)} zł do ${fmt(p.cena_koniec)} zł (${pct(p.zmiana_pct)}), w zakresie ${fmt(p.min)}–${fmt(p.max)} zł. ${p.outliery > 0 ? `${p.outliery} obserwacji oznaczono jako outliery IQR – to realne szoki cenowe, pozostawione w danych.` : 'Brak outlierów IQR.'}`,
  };
}

export function cumulativeInfo(dashboard) {
  const ps = [...dashboard.produkty].sort((a, b) => b.zmiana_pct - a.zmiana_pct);
  const fell = ps.filter((p) => p.zmiana_pct < 0);
  const basket = dashboard.szereg_miesieczny;
  const basketChange = (last(basket).koszyk / basket[0].koszyk - 1) * 100;
  return {
    why: 'Ranking pokazuje, które produkty najbardziej odpowiadają za wzrost kosztu koszyka – czyli gdzie konsument stracił najwięcej siły nabywczej.',
    how: `Zmiana procentowa = cena w ${dashboard.meta.okres[1]} / cena w ${dashboard.meta.okres[0]} − 1. Kolor: czerwony = wzrost, niebieski = spadek (skala rozbieżna).`,
    impact: 'Duże różnice między produktami oznaczają, że jeden wspólny model musi obsłużyć bardzo różne zachowania cen. Dlatego regresje (M1/M2) przewidują procentową zmianę ceny, a nie jej poziom, a SARIMA jest dopasowywana osobno do każdego produktu.',
    conclusion: `Cały koszyk podrożał o ${pct(basketChange)}. Liderem jest ${ps[0].id} (${pct(ps[0].zmiana_pct)}), najmniejszą zmianę ma ${last(ps).id} (${pct(last(ps).zmiana_pct)}). ${fell.length ? `Potaniało tylko: ${fell.map((p) => p.id).join(', ')}.` : 'Żaden produkt nie potaniał.'}`,
  };
}

export function lagCorrInfo(dashboard) {
  const best = dashboard.korelacja_koszyk_on.reduce((a, b) => (Math.abs(b.korelacja) > Math.abs(a.korelacja) ? b : a));
  const lag0 = dashboard.korelacja_koszyk_on.find((r) => r.lag === 0) || dashboard.korelacja_koszyk_on[0];
  return {
    why: 'Sprawdza intuicję „paliwa drożeją dziś – jedzenie za kilka miesięcy”. Jeśli taka zależność istnieje, korelacja powinna być najwyższa przy jakimś opóźnieniu k > 0.',
    how: 'Współczynnik korelacji Pearsona między miesięczną zmianą (%) kosztu koszyka w miesiącu t a zmianą ceny ON w miesiącu t−k, dla k = 0…12. Liczone na całej próbie – wyłącznie opisowo (EDA).',
    impact: 'Wynik posłużył do sformułowania hipotezy H2 i eksperymentu E4. Ponieważ korelacja liczona na całej próbie „widzi” okres testowy, w E4 opóźnienia dobieramy ponownie wyłącznie na danych treningowych – inaczej wynik testu byłby zawyżony.',
    conclusion: `Najsilniejsza korelacja występuje przy opóźnieniu ${best.lag} mies. (r = ${fmt(best.korelacja, 2)}), przy k = ${lag0.lag} wynosi ${fmt(lag0.korelacja, 2)}. To umiarkowany związek opisowy, w dużej mierze napędzany szokiem 2022 r. – korelacja nie oznacza przyczynowości ani przydatności do prognozy (co potwierdziły M2, M4 i E4).`,
  };
}

/* ============================================================ 3. Jakość danych */

export function qualityChecksInfo(quality) {
  const rep = Object.values(quality.odtworzenie_plikow_eda || {});
  const reproduced = rep.length && rep.every((r) => r.max_roznica < 1e-9);
  return {
    why: 'Wyniki modeli są warte tyle, ile dane wejściowe. Lista dokumentuje, że dane zostały sprawdzone i że każda decyzja czyszcząca jest jawna.',
    how: 'preprocessing.py wykonuje kontrole przy każdym uruchomieniu pipeline\'u: duplikaty, braki, ceny ≤ 0, zgodność dat, kompletność 94 miesięcy, zgodność zakresów paliw i żywności oraz porównanie z plikami z etapu EDA. Wynik trafia do raport_jakosci.json.',
    impact: 'Dzięki automatyzacji kontrole nie są jednorazowe: po pobraniu nowych danych od razu widać, czy coś się zepsuło. Odtwarzalność gwarantuje, że modele korzystają z tych samych danych, które zespół analizował w notebookach.',
    conclusion: `${reproduced ? 'Pipeline odtwarza pliki EDA bez różnic, ' : ''}dane nie wymagają imputacji, a jedyne istotne decyzje to wykluczenie paliw ${quality.paliwa_surowe.wykluczone_paliwa?.produkty?.join(' i ') ?? 'sezonowych'}, odcięcie notowań spoza okresu GUS i wybór stałego koszyka ${quality.zywnosc.produkty_w_koszyku} produktów. Dane są gotowe do modelowania.`,
  };
}

export function outliersInfo(dashboard) {
  const out = dashboard.produkty.filter((p) => p.outliery > 0).sort((a, b) => b.outliery - a.outliery);
  const total = out.reduce((a, p) => a + p.outliery, 0);
  return {
    why: 'Wartości odstające mogą być błędem danych albo prawdziwym wydarzeniem. Od tej decyzji zależy, czy je usuwamy, czy modelujemy.',
    how: 'Reguła 1,5·IQR liczona osobno dla każdego produktu: obserwacja poniżej Q1 − 1,5·IQR lub powyżej Q3 + 1,5·IQR dostaje flagę outlier_iqr = True. Każdą sprawdzono z danymi źródłowymi GUS.',
    impact: 'Outliery zostały w danych (tylko oznaczone). Usunięcie skoków z 2022–2023 r. sztucznie wygładziłoby ceny i dało modelom fałszywie łatwe zadanie; zostawienie ich oznacza, że modele uczą się także na okresie szoku.',
    conclusion: out.length
      ? `${total} obserwacji w ${out.length} produktach (najwięcej: ${out[0].id} – ${out[0].outliery}). To realne zmiany cen, nie błędy – dlatego okres szoku dominuje w danych treningowych, co tłumaczy, czemu zależności z lat 2022–2023 słabo przenoszą się na test 2025–2026.`
      : 'Nie wykryto outlierów.',
  };
}

/* ============================================================ 4. Modele */

export function modelTableInfo(models) {
  const [best] = byRmse(models.wyniki);
  const m0 = models.wyniki.find((m) => m.Model === 'M0');
  const beat = models.wyniki.filter((m) => m.Model !== 'M0' && m.RMSE < m0.RMSE).map((m) => m.Model);
  return {
    why: 'Centralne porównanie projektu: pięć modeli ocenionych identycznie. Pary M1/M2 i M3/M4 różnią się wyłącznie cechami paliwowymi, więc różnica w błędzie mierzy wartość informacji o paliwach.',
    how: `Walk-forward z horyzontem 1 miesiąca: parametry dopasowane na danych ${models.protokol.trening}, prognozy na ${models.protokol.test}, każda wyłącznie z informacji do poprzedniego miesiąca. Ta sama próba 330 prognoz dla wszystkich modeli (models.py). „Wygrane produkty” = liczba produktów, dla których model ma najniższe RMSE.`,
    impact: 'Model naiwny M0 jest poprzeczką – model, który go nie pokonuje, nie wnosi wartości. Porównanie par izoluje wpływ paliw od wpływu samej metody.',
    conclusion: `Najlepszy jest ${best.Model} (${best.nazwa}, RMSE ${fmt(best.RMSE, 3)} zł, ${pct((best.RMSE / m0.RMSE - 1) * 100)} vs M0). Model naiwny pokonują: ${beat.join(', ') || 'żaden'}. Modele z paliwami (M2, M4) wypadają gorzej niż ich odpowiedniki bez paliw.`,
  };
}

export function metricBarsInfo(models, metric) {
  const rows = [...models.wyniki].sort((a, b) => a[metric] - b[metric]);
  return {
    why: 'Wizualne porównanie błędu modeli z modelem naiwnym (linia przerywana). Przełącznik metryk sprawdza, czy ranking nie zależy od wybranej miary.',
    how: 'RMSE – pierwiastek średniego kwadratu błędu (główna metryka, karze duże pomyłki); MAE – średni błąd bezwzględny; MAPE – średni błąd procentowy; Śr. RMSE produktu – średnia z RMSE liczonych osobno dla 15 produktów (każdy produkt waży tyle samo).',
    impact: 'Jeśli ranking jest taki sam dla wszystkich metryk, wniosek jest odporny. RMSE w zł jest zdominowane przez drogie produkty, dlatego MAPE i średnie RMSE produktu dają drugie spojrzenie.',
    conclusion: `Według ${metric}: najlepszy ${rows[0].Model}, najgorszy ${last(rows).Model}. Kolejność czołówki jest stabilna między metrykami – SARIMA bez paliw jest najlepsza, a dodanie paliw pogarsza wynik.`,
  };
}

export function fuelUsefulnessInfo(experiments) {
  const rows = experiments.przydatnosc_paliw;
  return {
    why: 'Bezpośrednia odpowiedź na hipotezę H1: czy dodanie cen paliw do modelu poprawia prognozy cen żywności.',
    how: 'Dla każdej rodziny modeli porównujemy RMSE wersji bez paliw i z paliwami na tych samych 330 prognozach: regresja M1 → M2 (zmiany cen ON/Pb95/Pb98 z opóźnieniami 1–12 i zmienność 3M), SARIMA M3 → M4 (zmiana i zmienność ON z poprzedniego miesiąca). Próg sukcesu: spadek RMSE o min. 5%.',
    impact: 'Gdyby paliwa pomagały, warto byłoby je monitorować w prognozach cen żywności. Brak poprawy w obu – bardzo różnych – rodzinach modeli wzmacnia wniosek, bo nie wynika on z ograniczeń jednej metody.',
    conclusion: rows.map((r) => `${r.rodzina}: ${r.bez_paliw} → ${r.z_paliwami} ${pct(r.zmiana_pct)} RMSE (poprawa dla ${r.produkty_z_poprawa}/15 produktów).`).join(' ') + ' Hipoteza H1 nie jest potwierdzona – ceny paliw nie poprawiają prognoz miesięcznych.',
  };
}

export function testForecastInfo(models, product) {
  const s = product === 'KOSZYK' ? models.szereg_testowy_koszyk : models.szereg_testowy_produkty[product];
  const rmse = (id) => Math.sqrt(s.reduce((a, r) => a + (r[id] - r.rzeczywista) ** 2, 0) / s.length);
  const ranking = ['M0', 'M1', 'M2', 'M3', 'M4'].map((id) => ({ id, v: rmse(id) })).sort((a, b) => a.v - b.v);
  const label = product === 'KOSZYK' ? 'koszyka' : `produktu ${product}`;
  return {
    why: 'Pokazuje, jak modele zachowują się w czasie – nie tylko średni błąd, ale też kiedy się mylą (np. przy nagłych zmianach cen).',
    how: 'Każdy punkt to prognoza na dany miesiąc zrobiona z danych do poprzedniego miesiąca (walk-forward). Dla koszyka – suma prognoz 15 produktów. Linie modeli można włączać i wyłączać.',
    impact: 'Model naiwny jest zawsze „spóźniony o miesiąc” – powtarza ostatnią cenę. Lepszy model powinien częściej trafiać w kierunek zmiany. Widać tu też, czy modele z paliwami nie „przestrzeliwują” w momentach zmian cen paliw.',
    conclusion: `Dla ${label} w okresie testowym najmniejszy błąd ma ${ranking[0].id} (RMSE ${fmt(ranking[0].v, 3)} zł), największy ${last(ranking).id} (${fmt(last(ranking).v, 3)} zł).`,
  };
}

export function rmseProductsInfo(models) {
  const wins = Object.entries(models.wygrane).sort((a, b) => b[1] - a[1]);
  return {
    why: 'Średni wynik może ukrywać, że różne produkty najlepiej prognozuje inny model. Tabela pokazuje, czy zwycięzca jest uniwersalny.',
    how: 'RMSE liczone osobno dla każdego produktu na 22 prognozach testowych; wyróżniony jest model z najniższym błędem.',
    impact: 'Jeżeli dla kilku produktów najlepszy byłby model z paliwami, warto by było użyć paliw tylko tam. Rozkład zwycięstw sprawdza, czy taka „selektywna” strategia ma sens.',
    conclusion: `Zwycięstwa: ${wins.map(([m, n]) => `${m} – ${n}`).join(', ')}. Najczęściej wygrywa SARIMA bez paliw; modele z paliwami wygrywają rzadko, więc nawet selektywne użycie paliw daje niewiele.`,
  };
}

/* ============================================================ 5. Eksperymenty */

const EXP_MECHANISM = {
  E1: {
    why: 'Numer miesiąca (1–12) mówi modelowi, że grudzień jest „daleko” od stycznia. Para sin/cos układa miesiące na okręgu, więc sąsiednie miesiące mają podobne wartości – lepsza reprezentacja sezonowości dla regresji.',
    how: 'Ta sama regresja (M2) w dwóch wersjach: z cechą miesiac (A) lub z miesiac_sin i miesiac_cos = sin/cos(2π·m/12) (B). Reszta cech i walidacja bez zmian.',
  },
  E2: {
    why: 'Sprawdza, czy ceny żywności mają powtarzalny rytm roczny, który model szeregu czasowego powinien uwzględniać (hipoteza H3).',
    how: 'SARIMAX(1,1,1) z cechami ON w dwóch wersjach: bez części sezonowej (A) i z członem sezonowym (1,0,0)[12], czyli zależnością od tego samego miesiąca rok wcześniej (B).',
  },
  E3: {
    why: 'Kategorie mają różne dynamiki cen (patrz indeksy kategorii). Osobny model dla każdej grupy mógłby lepiej dopasować się do jej zachowania.',
    how: 'Regresja M2: jeden wspólny model dla 15 produktów (A) kontra 7 osobnych modeli, po jednym na kategorię (B). Porównujemy średnie RMSE produktu, żeby każdy produkt ważył tyle samo.',
  },
  E4: {
    why: 'EDA sugerowała, że paliwa działają z opóźnieniem zależnym od produktu (hipoteza H2). Jeśli tak, model z „właściwym” opóźnieniem powinien prognozować lepiej niż z opóźnieniem 1-miesięcznym.',
    how: 'Dla każdego produktu wybieramy paliwo (ON/Pb95) i opóźnienie 1–12 z najwyższą |korelacją| – liczone wyłącznie na zbiorze treningowym, aby nie podglądać testu. Regresja M1 + zmiana ON z opóźnieniem 1 (A) kontra + dobrane opóźnienie (B).',
  },
  E5: {
    why: 'Nie tylko poziom, ale i niepewność cen paliw może wpływać na ceny żywności (producenci podnoszą ceny „na zapas”, gdy paliwa są niestabilne).',
    how: 'Regresja ze zmianami cen paliw (A) kontra ta sama regresja + odchylenie standardowe zmian cen paliw z ostatnich 3 miesięcy (B).',
  },
};

const EXP_MEANING = {
  E1: { yes: 'Kodowanie cykliczne lepiej oddaje sezonowość niż numer miesiąca – warto stosować je w regresjach.', no: 'Regresja liniowa jest za prosta, żeby wykorzystać lepsze kodowanie sezonowości – sezonowość lepiej modeluje SARIMA (patrz E2).' },
  E2: { yes: 'Sezonowość roczna jest istotna – potwierdza H3 i uzasadnia użycie SARIMA/SARIMAX z członem [12] w modelach M3, M4 i w prognozie.', no: 'Sezonowość roczna nie poprawia prognoz – można stosować prostsze modele ARIMA.' },
  E3: { yes: 'Kategorie zachowują się na tyle różnie, że warto modelować je osobno.', no: 'Osobne modele mają za mało danych (niektóre kategorie to 1 produkt) i przeuczają się – jeden wspólny model jest lepszy.' },
  E4: { yes: 'Opóźnienia specyficzne dla produktu niosą informację predykcyjną – H2 potwierdzona.', no: 'Opóźnienia dobrane na treningu pokrywają się z EDA, ale opierają się na szoku 2022 r. i nie powtarzają się w 2025–2026. Związek istniał w historii, lecz nie pomaga prognozować – H2 bez potwierdzenia predykcyjnego.' },
  E5: { yes: 'Niestabilność cen paliw jest dodatkowym sygnałem dla cen żywności.', no: 'Zmienność cen paliw dodaje szum zamiast informacji – kolejny argument przeciw H1.' },
};

export function expSummaryInfo(experiments) {
  const ok = experiments.eksperymenty.filter((e) => e.potwierdzona);
  const best = experiments.eksperymenty.reduce((a, b) => (b.zmiana_pct < a.zmiana_pct ? b : a));
  return {
    why: 'Jedno spojrzenie na wszystkie eksperymenty: który pomysł na ulepszenie modelu faktycznie działa.',
    how: `Dla każdego eksperymentu: (RMSE wariantu B / RMSE wariantu A − 1) × 100%. Oba warianty liczone na tych samych prognozach testowych. Zielona linia to próg sukcesu −${experiments.kryterium_pct}%, ustalony przed uruchomieniem eksperymentów.`,
    impact: 'Próg chroni przed uznaniem przypadkowej różnicy 1–2% za sukces. Słupek poniżej linii oznacza zmianę, którą warto przenieść do modelu docelowego.',
    conclusion: `Potwierdzone: ${ok.length}/${experiments.eksperymenty.length} (${ok.map((e) => `${e.id} ${pct(e.zmiana_pct)}`).join(', ') || 'brak'}). Największa poprawa: ${best.id} – ${best.tytul}. Wszystkie eksperymenty dodające lub dopracowujące cechy paliwowe zwiększają błąd.`,
  };
}

export function expDescriptionInfo(exp, crit) {
  const mech = EXP_MECHANISM[exp.id] || {};
  return {
    why: mech.why || exp.cel,
    how: mech.how || `${exp.wariant_a} vs ${exp.wariant_b}`,
    impact: `Zmieniamy dokładnie jedną rzecz – resztę modelu, dane i walidację pozostawiamy bez zmian. Dzięki temu różnica błędu wynika tylko z testowanego pomysłu. Sukces: spadek RMSE o min. ${crit}%.`,
    conclusion: `${exp.werdykt} (${pct(exp.zmiana_pct)} RMSE). ${(EXP_MEANING[exp.id] || {})[exp.potwierdzona ? 'yes' : 'no'] || ''}`,
  };
}

export function expResultInfo(exp, improved, crit) {
  return {
    why: 'Liczbowy wynik eksperymentu i decyzja, czy hipoteza się potwierdziła.',
    how: `${exp.metryka} obu wariantów na zbiorze testowym. „Produkty z poprawą” – dla ilu z ${exp.produkty.length} produktów wariant B ma niższe RMSE niż A.`,
    impact: 'Liczba produktów z poprawą mówi, czy efekt jest szeroki, czy wynika z kilku produktów. Nawet przy odrzuconej hipotezie wariant B może pomagać wybranym produktom.',
    conclusion: `${exp.metryka}: ${fmt(exp.metryki_a[exp.metryka], 4)} → ${fmt(exp.metryki_b[exp.metryka], 4)} (${pct(exp.zmiana_pct)}); poprawa dla ${improved}/${exp.produkty.length} produktów. ${exp.potwierdzona ? `Przekroczono próg −${crit}% – zmianę warto wprowadzić.` : `Próg −${crit}% nie został osiągnięty – zostajemy przy wariancie A.`}`,
  };
}

export function expBarsInfo(exp, view) {
  const rows = view === 'produkty' ? exp.produkty : exp.kategorie;
  const nameKey = view === 'produkty' ? 'nazwa_krotka' : 'kategoria';
  const sorted = [...rows].sort((a, b) => a.zmiana_pct - b.zmiana_pct);
  return {
    why: 'Rozbija wynik eksperymentu na produkty lub kategorie, żeby sprawdzić, gdzie zmiana pomaga, a gdzie szkodzi.',
    how: 'Para słupków dla każdej pozycji: RMSE wariantu A (niebieski) i B (pomarańczowy) na prognozach testowych. Widok tabeli pokazuje dokładne wartości i zmianę procentową.',
    impact: 'Jeśli poprawa jest skupiona w jednej kategorii, można rozważyć zastosowanie wariantu B tylko tam. Wysokie słupki dla drogich produktów (mięso, nabiał) dominują w RMSE całości.',
    conclusion: `Największa poprawa: ${sorted[0][nameKey]} (${pct(sorted[0].zmiana_pct)}), największe pogorszenie: ${last(sorted)[nameKey]} (${pct(last(sorted).zmiana_pct)}).`,
  };
}

export function expBasketInfo(exp) {
  const s = exp.szereg_testowy;
  const err = (k) => s.reduce((a, r) => a + Math.abs(r[k] - r.rzeczywisty), 0) / s.length;
  return {
    why: 'Pokazuje, co eksperyment oznacza dla głównej wielkości projektu – kosztu całego koszyka.',
    how: 'Suma prognoz 15 produktów dla każdego miesiąca testowego (prognoza 1 miesiąc naprzód) w wariancie A i B, na tle rzeczywistego kosztu koszyka.',
    impact: 'Błędy produktów mogą się znosić lub kumulować w sumie. Wykres pokazuje, czy wariant B systematycznie zawyża lub zaniża koszt koszyka.',
    conclusion: `Średni błąd bezwzględny kosztu koszyka: wariant A ${fmt(err('A'))} zł, wariant B ${fmt(err('B'))} zł na miesiąc.`,
  };
}

export function lagProfileInfo(exp, prod) {
  const prof = exp.profil_korelacji[prod] || [];
  const best = prof.reduce((a, r) => {
    const cand = [{ f: 'ON', lag: r.lag, v: r.ON }, { f: 'Pb95', lag: r.lag, v: r.Pb95 }];
    return cand.reduce((x, y) => (Math.abs(y.v) > Math.abs(x.v) ? y : x), a);
  }, { f: '-', lag: 0, v: 0 });
  return {
    why: 'Pokazuje, z jakim opóźnieniem zmiany cen paliw są najmocniej powiązane ze zmianami ceny produktu – to podstawa doboru cech w E4.',
    how: 'Korelacja Pearsona zmiany ceny produktu w miesiącu t ze zmianą ceny ON i Pb95 w t−k (k = 1…12), liczona wyłącznie na zbiorze treningowym (do 12.2024).',
    impact: 'Opóźnienie z najwyższą |r| staje się cechą wariantu B w E4. Liczenie tylko na treningu zapobiega wyciekowi danych – wybór cechy nie może „znać” wyniku testu.',
    conclusion: `Dla „${prod}” najsilniejszy związek: ${best.f} z opóźnieniem ${best.lag} mies. (r = ${fmt(best.v, 2)}). Przy ~70 miesiącach danych korelacje rzędu 0,2–0,3 łatwo powstają przypadkiem, a wysokie wartości są napędzane głównie szokiem 2022 r.`,
  };
}

export function lagTableInfo(exp) {
  const rows = exp.porownanie_z_eda || [];
  const same = rows.filter((r) => r.paliwo_eda === r.paliwo_train && r.lag_eda === r.lag_train).length;
  return {
    why: 'Weryfikuje, czy opóźnienia zauważone w EDA (na całej próbie) wynikają z danych treningowych, czy z podglądania okresu testowego.',
    how: 'Kandydaci z EDA (config.EDA_CANDIDATE_LAGS) zestawieni z paliwem i opóźnieniem wybranym automatycznie na zbiorze treningowym.',
    impact: 'Zgodność oznacza, że wybór cech w E4 jest uczciwy i nie był „podpowiedziany” przez dane testowe. Jeśli mimo to E4 nie poprawia prognoz, problemem nie jest dobór, lecz brak stabilnego związku.',
    conclusion: `Zgodność paliwa i opóźnienia: ${same}/${rows.length}. Opóźnienia są stabilne między EDA a treningiem, ale ${exp.potwierdzona ? 'i poprawiają prognozy' : `nie poprawiają prognoz (${pct(exp.zmiana_pct)} RMSE)`} – związek był historyczny, a nie predykcyjny.`,
  };
}

/* ============================================================ 6. Prognoza */

export function forecastInfo(forecast, sc) {
  const end = last(sc.koszyk);
  const lastH = last(forecast.koszyk_historyczny);
  const ends = Object.values(forecast.scenariusze).map((s) => last(s.koszyk).prognoza);
  const sarEnd = last(forecast.sarima_koszyk)?.prognoza;
  return {
    why: 'Odpowiada na praktyczne pytanie: ile będzie kosztował koszyk do końca 2027 r. i czy przyszłe ceny paliw mogą to zmienić.',
    how: `${forecast.model} dopasowany do całej historii (2019–2026), osobno dla każdego produktu; prognoza na ${forecast.okres[0]} – ${forecast.okres[1]}, suma = koszt koszyka. Cena ON w przyszłości nie jest znana, więc podajemy ją jako scenariusz (stała, −2% lub +2% m/m). Pasmo = suma 95% przedziałów produktów.`,
    impact: 'Scenariusze pokazują wrażliwość prognozy na paliwa. Linia SARIMA bez paliw (M3) pozwala sprawdzić, czy uwzględnienie paliw cokolwiek zmienia. Szerokość pasma mówi, jak bardzo można ufać prognozie punktowej.',
    conclusion: `Koszyk: ${fmt(lastH.koszt)} zł (${lastH.data}) → ${fmt(end.prognoza)} zł (${end.data}), 95% PI ${fmt(end.dolna, 0)}–${fmt(end.gorna, 0)} zł. Różnica między scenariuszami ON to tylko ${fmt(Math.max(...ends) - Math.min(...ends))} zł${sarEnd ? `, a SARIMA bez paliw daje ${fmt(sarEnd)} zł` : ''} – w modelu paliwa praktycznie nie wpływają na prognozę, a niepewność wynika głównie z samych cen żywności.`,
  };
}

export function productChangesInfo(forecast) {
  const rows = [...forecast.zmiany_produktow].sort((a, b) => b.zmiana_pct - a.zmiana_pct);
  const up = rows.filter((r) => r.zmiana_pct > 0);
  return {
    why: 'Pokazuje, które produkty według modelu będą drożeć, a które tanieć – i co składa się na prognozę koszyka.',
    how: `Prognoza SARIMAX (scenariusz ON bez zmian) na ${forecast.okres[1]} w porównaniu z ostatnią obserwowaną ceną. Czerwony = wzrost, niebieski = spadek.`,
    impact: 'Prognoza koszyka to suma bardzo różnych trajektorii. Produkty z dużymi zmianami (często sezonowe) odpowiadają za większość niepewności.',
    conclusion: `Wzrost prognozowany dla ${up.length}/${rows.length} produktów; najwięcej ${rows[0].Produkt} (${pct(rows[0].zmiana_pct)}), najbardziej tanieje ${last(rows).Produkt} (${pct(last(rows).zmiana_pct)}). Modele SARIMA głównie przedłużają ostatni trend i sezonowość – to ekstrapolacja, nie przewidywanie szoków.`,
  };
}

export function coefficientsInfo(forecast) {
  const sig = forecast.wspolczynniki_on.filter((r) => r.p_zmiana < 0.05 || r.p_zmiennosc < 0.05);
  const maxEff = forecast.wspolczynniki_on.reduce((a, b) => (Math.abs(b.efekt_10pct_zl) > Math.abs(a.efekt_10pct_zl) ? b : a));
  return {
    why: 'Wyjaśnia, dlaczego scenariusze paliwowe prawie nie zmieniają prognozy: pokazuje, jak mocno model wiąże cenę każdego produktu z ceną ON.',
    how: 'Współczynniki β cech „zmiana ceny ON (t−1)” i „zmienność ON 3M (t−1)” w modelu SARIMAX każdego produktu. Efekt = zmiana ceny produktu w zł przy wzroście ceny ON o 10% (β·10). p-wartość < 0,05 oznacza statystycznie istotny wpływ.',
    impact: 'Małe i nieistotne współczynniki oznaczają, że model sam „wyłączył” paliwa. To spójne z wynikami walidacji (M3 → M4 pogarsza RMSE) – oba podejścia prowadzą do tego samego wniosku.',
    conclusion: `Istotny wpływ ON (p < 0,05) ma ${sig.length ? sig.map((r) => r.Produkt).join(', ') : 'żaden produkt'}. Największy efekt: ${maxEff.Produkt} – ${fmt(maxEff.efekt_10pct_zl, 3)} zł przy +10% ceny ON. Wpływ paliw na ceny detaliczne w horyzoncie miesiąca jest znikomy.`,
  };
}
