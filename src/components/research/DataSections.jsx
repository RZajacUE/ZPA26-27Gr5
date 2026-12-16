import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer, LineChart, BarChart, Line, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine,
} from '../charts/RechartsComponents';
import {
  Section, Card, Kpi, SeriesToggle, Select, Segmented, ChartWithTable, SimpleTable,
  FUEL_COLORS, CATEGORY_COLORS, DIVERGING, actualColor, fmt, fmtPct, zeroDomain,
} from './ui';
import { useSeriesToggle } from './useSeriesToggle';
import {
  basketIndexInfo, categoriesInfo, productInfo as productInfoText, cumulativeInfo, lagCorrInfo, qualityChecksInfo, outliersInfo,
} from './chartInfo';

const RANGES = [
  { id: 'ALL', label: 'Całość' },
  { id: '2022', label: 'Od 2022' },
  { id: '24M', label: 'Ostatnie 24 mies.' },
];

function filterRange(series, range) {
  if (range === '2022') return series.filter((r) => r.data >= '2022-01');
  if (range === '24M') return series.slice(-24);
  return series;
}

/* ------------------------------------------------------------------ 1. Przegląd */
export function OverviewSection({ dashboard, models, experiments }) {
  const best = [...models.wyniki].sort((a, b) => a.RMSE - b.RMSE)[0];
  const naive = models.wyniki.find((m) => m.Model === 'M0');
  const confirmed = experiments.eksperymenty.filter((e) => e.potwierdzona).length;
  const s = dashboard.szereg_miesieczny;
  const first = s[0];
  const last = s[s.length - 1];

  return (
    <Section
      id="sec-res-overview"
      eyebrow="Pytanie badawcze"
      title="Wpływ zmian cen paliw na koszt koszyka podstawowych produktów i siłę nabywczą"
      description="Czy informacja o hurtowych cenach paliw ORLEN poprawia prognozy cen detalicznych żywności (GUS) i jak zmieniał się koszt stałego koszyka 15 produktów w latach 2019–2026?"
    >
      <div className="research-kpi-grid">
        <Kpi label="Okres danych" value={`${dashboard.meta.okres[0]} – ${dashboard.meta.okres[1]}`} note={`${dashboard.meta.miesiace} miesięcy`} />
        <Kpi label="Rekordy po czyszczeniu" value={fmt(dashboard.meta.rekordy_paliwa_dzienne + dashboard.meta.rekordy_zywnosc, 0)}
          note={`${fmt(dashboard.meta.rekordy_paliwa_dzienne, 0)} notowań paliw + ${fmt(dashboard.meta.rekordy_zywnosc, 0)} cen GUS`} />
        <Kpi label="Koszt koszyka" value={fmt(last.koszyk)} unit=" zł"
          note={`${fmtPct((last.koszyk / first.koszyk - 1) * 100)} od ${first.data} (${fmt(first.koszyk)} zł)`} />
        <Kpi label="Najlepszy model (RMSE)" value={`${best.Model} · ${best.nazwa}`}
          note={`${fmtPct((best.RMSE / naive.RMSE - 1) * 100)} względem modelu naiwnego M0`} tone="good" />
        <Kpi label="Eksperymenty" value={`${confirmed} / ${experiments.eksperymenty.length}`}
          note="hipotez potwierdzonych (kryterium: −5% RMSE)" />
      </div>

      <div className="research-grid-2">
        <Card title="Hipotezy projektu">
          <ul className="research-list">
            <li><strong>H1.</strong> Uwzględnienie zmian cen paliw poprawia prognozy cen żywności (M1→M2, M3→M4, E5).</li>
            <li><strong>H2.</strong> Ceny paliw wpływają na ceny żywności z opóźnieniem zależnym od produktu (E4).</li>
            <li><strong>H3.</strong> Ceny żywności mają sezonowość roczną, którą warto modelować (E1, E2).</li>
          </ul>
        </Card>
        <Card title="Kryterium sukcesu">
          <p className="research-text">
            Model jest użyteczny, jeśli w walidacji walk-forward ({models.protokol.test}) osiąga niższe RMSE niż model naiwny M0
            (ostatnia znana cena). Wariant eksperymentu jest przyjmowany, gdy obniża RMSE o co najmniej {experiments.kryterium_pct}%.
          </p>
          <p className="research-text muted">{models.protokol.opis}</p>
        </Card>
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------ 2. Dane */
export function DataSection({ dashboard, isDarkMode }) {
  const [range, setRange] = useState('ALL');
  const [product, setProduct] = useState(dashboard.produkty[0].id);
  const series = useMemo(() => filterRange(dashboard.szereg_miesieczny, range), [dashboard, range]);
  const categories = dashboard.meta.kategorie;
  const productInfo = dashboard.produkty.find((p) => p.id === product);

  const corr = dashboard.korelacja_koszyk_on.map((r) => ({
    ...r,
    lagLabel: `${r.lag}`,
    kolor: r.korelacja >= 0 ? DIVERGING.better : DIVERGING.worse,
  }));

  const productRanking = [...dashboard.produkty].sort((a, b) => b.zmiana_pct - a.zmiana_pct);

  const indexSeries = [
    { id: 'indeks_koszyka', label: 'Koszyk 15 produktów', color: actualColor(isDarkMode), width: 3 },
    { id: 'ONEkodiesel_indeks', label: 'Olej napędowy (ON)', color: FUEL_COLORS.ON },
    { id: 'Pb95_indeks', label: 'Benzyna Pb95', color: FUEL_COLORS.Pb95 },
  ];
  const indexToggle = useSeriesToggle(indexSeries.map((x) => x.id));
  const categorySeries = categories.map((c, i) => ({ id: `kat:${c}`, label: c, color: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }));
  const categoryToggle = useSeriesToggle(categorySeries.map((x) => x.id));

  return (
    <Section
      id="sec-res-data"
      eyebrow="Dane przetworzone"
      title="Ceny paliw i żywności 2019–2026"
      description="Dane z data/processed/ – mediany miesięczne cen hurtowych ORLEN (PLN/l) oraz średnie ceny detaliczne GUS dla stałego koszyka 15 produktów."
    >
      <div className="research-filter-row">
        <Segmented options={RANGES} value={range} onChange={setRange} ariaLabel="Zakres czasu" />
      </div>

      <Card
        title="Koszyk żywności vs ceny paliw (indeks, styczeń 2019 = 100)"
        info={basketIndexInfo(dashboard)}
        subtitle="Wspólna skala indeksowa zamiast dwóch osi – widać, że ceny paliw rosły szybciej i gwałtowniej, a koszt koszyka narastał z opóźnieniem i nie spadł po 2022 r."
      >
        <SeriesToggle series={indexSeries} state={indexToggle} />
        <ChartWithTable
          chart={(
            <ResponsiveContainer height={340}>
              <LineChart data={series}>
                <CartesianGrid />
                <XAxis dataKey="data" />
                <YAxis tickFormatter={(v) => v.toFixed(0)} />
                <ReferenceLine y={100} stroke="#94A3B8" label="2019-01 = 100" />
                <Tooltip formatter={(v) => fmt(v, 1)} />
                {indexSeries.filter((x) => indexToggle.isOn(x.id)).map((x) => (
                  <Line key={x.id} dataKey={x.id} name={x.label} stroke={x.color} strokeWidth={x.width ?? 2} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          )}
          columns={[
            { key: 'data', label: 'Miesiąc' },
            { key: 'koszyk', label: 'Koszyk [zł]', align: 'right', render: (v) => fmt(v) },
            { key: 'ONEkodiesel', label: 'ON [zł/l]', align: 'right', render: (v) => fmt(v, 3) },
            { key: 'Pb95', label: 'Pb95 [zł/l]', align: 'right', render: (v) => fmt(v, 3) },
            { key: 'indeks_koszyka', label: 'Indeks koszyka', align: 'right', render: (v) => fmt(v, 1) },
          ]}
          rows={series}
        />
      </Card>

      <div className="research-grid-2">
        <Card title="Indeksy cen według kategorii (2019-01 = 100)" info={categoriesInfo(dashboard)} subtitle="Średnia indeksów produktów w kategorii. Kliknij kategorię, aby ją ukryć; dwuklik – pokaż tylko ją.">
          <SeriesToggle series={categorySeries} state={categoryToggle} />
          <ResponsiveContainer height={320}>
            <LineChart data={series}>
              <CartesianGrid />
              <XAxis dataKey="data" />
              <YAxis tickFormatter={(v) => v.toFixed(0)} />
              <ReferenceLine y={100} stroke="#94A3B8" />
              <Tooltip formatter={(v) => fmt(v, 1)} />
              {categorySeries.filter((x) => categoryToggle.isOn(x.id)).map((x) => (
                <Line key={x.id} dataKey={x.id} name={x.label} stroke={x.color} strokeWidth={2} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </Card>

        <Card
          title="Cena wybranego produktu"
          info={productInfoText(dashboard, productInfo)}
          subtitle={productInfo ? `${productInfo.nazwa} • ${productInfo.kategoria} • zmiana ${fmtPct(productInfo.zmiana_pct)}` : ''}
          actions={(
            <Select value={product} onChange={setProduct} options={dashboard.produkty.map((p) => ({ id: p.id, label: p.id }))} />
          )}
        >
          <ResponsiveContainer height={320}>
            <LineChart data={series}>
              <CartesianGrid />
              <XAxis dataKey="data" />
              <YAxis tickFormatter={(v) => v.toFixed(2)} />
              <Tooltip formatter={(v) => `${fmt(v)} zł`} />
              <Line dataKey={product} name={product} stroke={actualColor(isDarkMode)} strokeWidth={2.2} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <div className="research-grid-2">
        <Card title="Skumulowana zmiana cen produktów" info={cumulativeInfo(dashboard)} subtitle={`${dashboard.meta.okres[0]} → ${dashboard.meta.okres[1]}`}>
          <ChartWithTable
            chart={(
              <ResponsiveContainer height={340}>
                <BarChart data={productRanking} margin={{ top: 15, right: 18, left: 44, bottom: 70 }}>
                  <CartesianGrid />
                  <XAxis dataKey="id" />
                  <YAxis domain={zeroDomain(productRanking.map((p) => p.zmiana_pct))} tickFormatter={(v) => `${v.toFixed(0)}%`} />
                  <Tooltip formatter={(v) => fmtPct(v)} />
                  <Bar dataKey="zmiana_pct" name="Zmiana ceny" fill={DIVERGING.worse} />
                </BarChart>
              </ResponsiveContainer>
            )}
            columns={[
              { key: 'id', label: 'Produkt' },
              { key: 'kategoria', label: 'Kategoria' },
              { key: 'cena_start', label: 'Cena 2019-01', align: 'right', render: (v) => fmt(v) },
              { key: 'cena_koniec', label: 'Cena 2026-10', align: 'right', render: (v) => fmt(v) },
              { key: 'zmiana_pct', label: 'Zmiana', align: 'right', render: (v) => fmtPct(v) },
            ]}
            rows={productRanking}
          />
        </Card>

        <Card
          title="Korelacja zmian koszyka ze zmianą ceny ON opóźnioną o k miesięcy"
          info={lagCorrInfo(dashboard)}
          subtitle="Opis EDA na całej próbie (nie do doboru cech). Korelacja nie oznacza przyczynowości."
        >
          <ResponsiveContainer height={340}>
            <BarChart data={corr} margin={{ top: 15, right: 18, left: 44, bottom: 30 }}>
              <CartesianGrid />
              <XAxis dataKey="lagLabel" />
              <YAxis domain={zeroDomain(corr.map((c) => c.korelacja))} tickFormatter={(v) => v.toFixed(2)} />
              <ReferenceLine y={0} stroke="#94A3B8" />
              <Tooltip labelFormatter={(l) => `Opóźnienie: ${l} mies.`} formatter={(v) => fmt(v, 3)} />
              <Bar dataKey="korelacja" name="r Pearsona" colorKey="kolor" fill={DIVERGING.better} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------ 3. Jakość danych */
export function QualitySection({ quality, dashboard }) {
  const fs = quality.paliwa_surowe;
  const fm = quality.paliwa_miesieczne;
  const fz = quality.zywnosc;
  const rep = quality.odtworzenie_plikow_eda || {};
  const ok = (b) => (b ? '✔ OK' : '✖ Problem');

  const checks = [
    { zbior: 'Paliwa – surowe', test: 'Rekordy surowe → po czyszczeniu', wynik: `${fmt(fs.rekordy_surowe, 0)} → ${fmt(fs.rekordy_po_czyszczeniu, 0)}` },
    { zbior: 'Paliwa – surowe', test: 'Wykluczone paliwa', wynik: `${fs.wykluczone_paliwa.produkty.join(', ')} (${fmt(fs.wykluczone_paliwa.rekordy, 0)} rek.)` },
    { zbior: 'Paliwa – surowe', test: 'Braki publishFrom / unit / lokalizacja', wynik: `${fmt(fs.braki_publishFrom_pct, 1)}% / ${fmt(fs.braki_unit_pct, 1)}% / ${fmt(fs.braki_lokalizacji_pct, 1)}%` },
    { zbior: 'Paliwa – surowe', test: 'Duplikaty, ceny ≤ 0, daty z przyszłości', wynik: `${fs.duplikaty} / ${fs.ceny_niedodatnie} / ${fs.daty_z_przyszlosci}` },
    { zbior: 'Paliwa – surowe', test: 'Notowania po okresie danych GUS (odcięte)', wynik: fmt(fs.odciete_notowania_po_okresie_zywnosci, 0) },
    { zbior: 'Paliwa – surowe', test: 'Outliery IQR (oznaczone, nie usunięte)', wynik: fmt(fs.outliery_iqr_dzienne, 0) },
    { zbior: 'Paliwa – miesięczne', test: 'Obserwacje na paliwo', wynik: Object.entries(fm.obserwacje_na_paliwo).map(([k, v]) => `${k}: ${v}`).join(', ') },
    { zbior: 'Paliwa – miesięczne', test: 'Zgodność kolumny data z rok/miesiac', wynik: ok(fm.zgodnosc_data_rok_miesiac) },
    { zbior: 'Paliwa – miesięczne', test: 'Duplikaty kluczy / braki', wynik: `${fm.duplikaty_kluczy} / ${fm.braki}` },
    { zbior: 'Żywność GUS', test: 'Produkty surowe → koszyk', wynik: `${fz.produkty_surowe} → ${fz.produkty_w_koszyku}` },
    { zbior: 'Żywność GUS', test: 'Ceny zerowe (poza koszykiem)', wynik: `${fz.ceny_zerowe.liczba} – ${fz.ceny_zerowe.produkty.join(', ')}` },
    { zbior: 'Żywność GUS', test: 'Kompletne szeregi 94 miesięcy', wynik: ok(fz.kompletne_szeregi) },
    { zbior: 'Oba zbiory', test: 'Zgodność zakresu miesięcy', wynik: `${ok(quality.zgodnosc_czasowa.zgodne)} (${quality.zgodnosc_czasowa.wspolne} wspólnych)` },
    ...Object.entries(rep).map(([file, r]) => ({ zbior: 'Odtwarzalność', test: `Pipeline odtwarza data/${file}`, wynik: `${ok(r.max_roznica < 1e-9)} (max różnica ${r.max_roznica.toExponential(1)})` })),
  ];

  const outliers = dashboard.produkty.filter((p) => p.outliery > 0).map((p) => ({ ...p }));

  return (
    <Section
      id="sec-res-quality"
      eyebrow="Kontrola jakości"
      title="Automatyczne kontrole jakości danych"
      description="Wyniki kontroli wykonywanych przy każdym uruchomieniu pipeline'u (data/processed/raport_jakosci.json). Decyzje opisuje docs/jakosc_danych.md."
    >
      <div className="research-grid-2 wide-left">
        <Card title="Lista kontroli" info={qualityChecksInfo(quality)}>
          <SimpleTable
            columns={[{ key: 'zbior', label: 'Zbiór' }, { key: 'test', label: 'Kontrola' }, { key: 'wynik', label: 'Wynik' }]}
            rows={checks}
          />
        </Card>
        <Card title="Outliery IQR w cenach żywności" info={outliersInfo(dashboard)} subtitle="Oznaczone flagą outlier_iqr i pozostawione – potwierdzono zgodność ze źródłem.">
          {outliers.length ? (
            <ResponsiveContainer height={260}>
              <BarChart data={outliers} margin={{ top: 15, right: 18, left: 30, bottom: 30 }}>
                <CartesianGrid />
                <XAxis dataKey="id" />
                <YAxis domain={[0, 'auto']} tickFormatter={(v) => v.toFixed(0)} />
                <Tooltip formatter={(v) => `${v} obs.`} />
                <Bar dataKey="outliery" name="Liczba obserwacji" fill={DIVERGING.better} />
              </BarChart>
            </ResponsiveContainer>
          ) : <p className="research-text">Brak outlierów.</p>}
          <ul className="research-list compact">
            {Object.entries(quality.decyzje).map(([k, v]) => (
              <li key={k}><strong>{k}:</strong> {v}</li>
            ))}
          </ul>
        </Card>
      </div>
    </Section>
  );
}
