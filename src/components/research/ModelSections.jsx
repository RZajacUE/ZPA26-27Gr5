import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer, LineChart, BarChart, ComposedChart, Line, Area, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceLine,
} from '../charts/RechartsComponents';
import {
  Section, Card, Kpi, Select, Segmented, ChartWithTable, SimpleTable, VerdictBadge, SeriesToggle,
  MODEL_COLORS, VARIANT_COLORS, DIVERGING, FUEL_COLORS, actualColor, fmt, fmtPct, zeroDomain,
} from './ui';
import { useSeriesToggle } from './useSeriesToggle';
import {
  modelTableInfo, metricBarsInfo, fuelUsefulnessInfo, testForecastInfo, rmseProductsInfo,
  expSummaryInfo, expDescriptionInfo, expResultInfo, expBarsInfo, expBasketInfo, lagProfileInfo, lagTableInfo,
  forecastInfo, productChangesInfo, coefficientsInfo,
} from './chartInfo';

const MODEL_IDS = ['M0', 'M1', 'M2', 'M3', 'M4'];
const METRICS = [
  { id: 'RMSE', label: 'RMSE [zł]', nd: 4 },
  { id: 'MAE', label: 'MAE [zł]', nd: 4 },
  { id: 'MAPE', label: 'MAPE [%]', nd: 2 },
  { id: 'RMSE_sr_produkt', label: 'Śr. RMSE produktu', nd: 4 },
];

/* ------------------------------------------------------------------ 4. Modele M0–M4 */
export function ModelsSection({ models, experiments, isDarkMode }) {
  const [metric, setMetric] = useState('RMSE');
  const [product, setProduct] = useState('KOSZYK');
  const metricInfo = METRICS.find((m) => m.id === metric);

  const naive = models.wyniki.find((m) => m.Model === 'M0');
  const bars = models.wyniki.map((m) => ({ ...m, label: `${m.Model} ${m.nazwa}`, kolor: MODEL_COLORS[m.Model] }));
  const bestId = [...models.wyniki].sort((a, b) => a.RMSE - b.RMSE)[0].Model;

  const series = product === 'KOSZYK' ? models.szereg_testowy_koszyk : models.szereg_testowy_produkty[product];
  const productOptions = [{ id: 'KOSZYK', label: 'Koszyk (suma 15 produktów)' },
    ...Object.keys(models.szereg_testowy_produkty).map((p) => ({ id: p, label: p }))];

  const testSeries = [
    { id: 'rzeczywista', label: 'Rzeczywista', color: actualColor(isDarkMode), width: 3 },
    ...MODEL_IDS.map((id) => ({ id, label: `${id} ${models.wyniki.find((m) => m.Model === id)?.nazwa ?? ''}`.trim(), color: MODEL_COLORS[id], dash: '5 4' })),
  ];
  const testToggle = useSeriesToggle(testSeries.map((x) => x.id), ['M1', 'M2']);

  return (
    <Section
      id="sec-res-models"
      eyebrow="Porównanie modeli"
      title="M0 → M1 → M2 → M3 → M4"
      description={`Wszystkie modele oceniane identycznie: walk-forward, horyzont 1 miesiąca, trening ${models.protokol.trening}, test ${models.protokol.test} (15 produktów × 22 miesiące).`}
    >
      <Card title="Wyniki modeli M0–M4 na zbiorze testowym" info={modelTableInfo(models)}>
        <SimpleTable
          columns={[
            { key: 'Model', label: 'Model', render: (v) => <span className="model-chip" style={{ borderColor: MODEL_COLORS[v] }}><i style={{ background: MODEL_COLORS[v] }} />{v}</span> },
            { key: 'metoda', label: 'Metoda' },
            { key: 'dane', label: 'Dane' },
            { key: 'RMSE', label: 'RMSE', align: 'right', render: (v) => fmt(v, 4) },
            { key: 'RMSE_sr_produkt', label: 'Śr. RMSE prod.', align: 'right', render: (v) => fmt(v, 4) },
            { key: 'MAE', label: 'MAE', align: 'right', render: (v) => fmt(v, 4) },
            { key: 'MAPE', label: 'MAPE', align: 'right', render: (v) => `${fmt(v, 2)}%` },
            { key: 'RMSE', label: 'vs M0', align: 'right', render: (v) => fmtPct((v / naive.RMSE - 1) * 100) },
            { key: 'Model', label: 'Wygrane produkty', align: 'right', render: (v) => models.wygrane[v] || 0 },
          ]}
          rows={models.wyniki}
          highlight={(r) => r.Model === bestId}
        />
      </Card>

      <div className="research-grid-2">
        <Card
          title="Błąd prognozy według modelu"
          info={metricBarsInfo(models, metric)}
          subtitle="Niżej = lepiej. Linia przerywana: model naiwny M0."
          actions={<Segmented options={METRICS.map((m) => ({ id: m.id, label: m.label.split(' ')[0] }))} value={metric} onChange={setMetric} ariaLabel="Metryka" />}
        >
          <ResponsiveContainer height={320}>
            <BarChart data={bars} margin={{ top: 15, right: 18, left: 54, bottom: 30 }}>
              <CartesianGrid />
              <XAxis dataKey="Model" />
              <YAxis domain={[0, 'auto']} tickFormatter={(v) => v.toFixed(metricInfo.nd === 2 ? 1 : 2)} />
              <ReferenceLine y={naive[metric]} stroke="#94A3B8" label="M0" />
              <Tooltip labelFormatter={(l, row) => row?.label || l} formatter={(v) => fmt(v, metricInfo.nd)} />
              <Bar dataKey={metric} name={metricInfo.label} colorKey="kolor" fill={MODEL_COLORS.M0} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Czy cechy paliwowe pomagają?" info={fuelUsefulnessInfo(experiments)} subtitle="Ta sama rodzina modeli z cechami paliw i bez nich.">
          <div className="fuel-usefulness-grid">
            {experiments.przydatnosc_paliw.map((u) => (
              <div key={u.rodzina} className="fuel-usefulness-item">
                <span className="fu-title">{u.rodzina}: {u.bez_paliw} → {u.z_paliwami}</span>
                <span className={`fu-change ${u.zmiana_pct < 0 ? 'better' : 'worse'}`}>{fmtPct(u.zmiana_pct)} RMSE</span>
                <span className="fu-note">Poprawa dla {u.produkty_z_poprawa} z 15 produktów</span>
                <VerdictBadge confirmed={u.zmiana_pct <= -experiments.kryterium_pct}>
                  {u.zmiana_pct <= -experiments.kryterium_pct ? 'Paliwa poprawiają prognozę' : 'Paliwa nie poprawiają prognozy'}
                </VerdictBadge>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card
        title="Prognozy 1-miesięczne w okresie testowym"
        info={testForecastInfo(models, product)}
        subtitle="Wartości rzeczywiste vs prognozy wybranych modeli. Zaznacz modele, aby je porównać."
        actions={<Select value={product} onChange={setProduct} options={productOptions} />}
      >
        <SeriesToggle series={testSeries} state={testToggle} />
        <ChartWithTable
          chart={(
            <ResponsiveContainer height={340}>
              <LineChart data={series}>
                <CartesianGrid />
                <XAxis dataKey="data" />
                <YAxis tickFormatter={(v) => v.toFixed(product === 'KOSZYK' ? 0 : 2)} />
                <Tooltip formatter={(v) => `${fmt(v)} zł`} />
                {testSeries.filter((x) => testToggle.isOn(x.id)).map((x) => (
                  <Line key={x.id} dataKey={x.id} name={x.label} stroke={x.color} strokeWidth={x.width ?? 2} strokeDasharray={x.dash} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          )}
          columns={[{ key: 'data', label: 'Miesiąc' }, { key: 'rzeczywista', label: 'Rzeczywista', align: 'right', render: (v) => fmt(v) },
            ...MODEL_IDS.map((id) => ({ key: id, label: id, align: 'right', render: (v) => fmt(v) }))]}
          rows={series}
        />
      </Card>

      <Card title="RMSE według produktu" info={rmseProductsInfo(models)} subtitle="Wyróżniono najlepszy model dla każdego produktu.">
        <SimpleTable
          columns={[
            { key: 'Produkt', label: 'Produkt' },
            { key: 'kategoria', label: 'Kategoria' },
            ...MODEL_IDS.map((id) => ({
              key: id, label: id, align: 'right',
              render: (v, row) => <span className={row.najlepszy === id ? 'cell-best' : ''}>{fmt(v, 3)}</span>,
            })),
            { key: 'najlepszy', label: 'Najlepszy' },
          ]}
          rows={models.rmse_produkty}
        />
      </Card>
    </Section>
  );
}

/* ------------------------------------------------------------------ 5. Eksperymenty */
export function ExperimentsSection({ experiments, isDarkMode }) {
  const list = experiments.eksperymenty;
  const [active, setActive] = useState(list[0].id);
  const [view, setView] = useState('produkty');
  const exp = list.find((e) => e.id === active);

  const summary = list.map((e) => ({
    id: e.id, tytul: e.tytul, zmiana: e.zmiana_pct,
    kolor: e.zmiana_pct < 0 ? DIVERGING.better : DIVERGING.worse,
  }));

  return (
    <Section
      id="sec-res-experiments"
      eyebrow="Eksperymenty (LAB6)"
      title="Hipoteza → warunki → pomiar → wniosek"
      description={`W każdym eksperymencie zmieniana jest dokładnie jedna rzecz; podział danych, metryka i kod są te same. Kryterium sukcesu ustalone przed uruchomieniem: spadek RMSE wariantu B o min. ${experiments.kryterium_pct}%.`}
    >
      <Card title="Podsumowanie: zmiana RMSE wariantu B względem A" info={expSummaryInfo(experiments)} subtitle={`Poniżej linii −${experiments.kryterium_pct}% hipoteza jest potwierdzona.`}>
        <ChartWithTable
          chart={(
            <ResponsiveContainer height={260}>
              <BarChart data={summary} margin={{ top: 15, right: 18, left: 44, bottom: 30 }}>
                <CartesianGrid />
                <XAxis dataKey="id" />
                <YAxis domain={zeroDomain([...summary.map((s) => s.zmiana), -experiments.kryterium_pct])} tickFormatter={(v) => `${v.toFixed(0)}%`} />
                <ReferenceLine y={-experiments.kryterium_pct} stroke="#16A34A" label={`próg −${experiments.kryterium_pct}%`} />
                <ReferenceLine y={0} stroke="#94A3B8" />
                <Tooltip labelFormatter={(l, row) => `${l}: ${row?.tytul || ''}`} formatter={(v) => fmtPct(v)} />
                <Bar dataKey="zmiana" name="Zmiana RMSE (B vs A)" colorKey="kolor" fill={DIVERGING.better} />
              </BarChart>
            </ResponsiveContainer>
          )}
          columns={[
            { key: 'id', label: 'Nr' }, { key: 'tytul', label: 'Eksperyment' },
            { key: 'zmiana', label: 'Zmiana RMSE', align: 'right', render: (v) => fmtPct(v) },
          ]}
          rows={summary}
        />
      </Card>

      <div className="experiment-tabs" role="tablist">
        {list.map((e) => (
          <button key={e.id} type="button" role="tab" aria-selected={active === e.id}
            className={`experiment-tab ${active === e.id ? 'active' : ''}`} onClick={() => setActive(e.id)}>
            <span className="exp-tab-id">{e.id}</span>
            <span className="exp-tab-title">{e.tytul}</span>
            <span className={`exp-tab-dot ${e.potwierdzona ? 'ok' : 'no'}`} />
          </button>
        ))}
      </div>

      <ExperimentDetail exp={exp} view={view} setView={setView} isDarkMode={isDarkMode} crit={experiments.kryterium_pct} />
    </Section>
  );
}

function ExperimentDetail({ exp, view, setView, isDarkMode, crit }) {
  const m = exp.metryka;
  const nd = m === 'MAPE' ? 2 : 4;
  const rows = view === 'produkty'
    ? exp.produkty.map((p) => ({ ...p, label: p.nazwa_krotka }))
    : exp.kategorie.map((k) => ({ ...k, label: k.kategoria }));
  const improved = exp.produkty.filter((p) => p.zmiana_pct < 0).length;
  const abSeries = [
    { id: 'rzeczywisty', label: 'Rzeczywisty', color: actualColor(isDarkMode), width: 3 },
    { id: 'A', label: 'Wariant A', color: VARIANT_COLORS.A, dash: '5 4' },
    { id: 'B', label: 'Wariant B', color: VARIANT_COLORS.B, dash: '5 4' },
  ];
  const abToggle = useSeriesToggle(abSeries.map((x) => x.id));

  return (
    <div className="experiment-detail">
      <div className="research-grid-2 wide-left">
        <Card title={`${exp.id} – ${exp.tytul}`} info={expDescriptionInfo(exp, crit)} subtitle={`Odpowiedzialny: ${exp.odpowiedzialny}`}>
          <dl className="experiment-dl">
            <dt>Cel</dt><dd>{exp.cel}</dd>
            <dt>Hipoteza</dt><dd>{exp.hipoteza}</dd>
            <dt><span className="variant-dot" style={{ background: VARIANT_COLORS.A }} />Wariant A</dt><dd>{exp.wariant_a}</dd>
            <dt><span className="variant-dot" style={{ background: VARIANT_COLORS.B }} />Wariant B</dt><dd>{exp.wariant_b}</dd>
            <dt>Kryterium</dt><dd>{exp.kryterium}</dd>
          </dl>
        </Card>
        <Card title="Wynik" info={expResultInfo(exp, improved, crit)}>
          <div className="research-kpi-grid two">
            <Kpi label={`${m} – wariant A`} value={fmt(exp.metryki_a[m], nd)} />
            <Kpi label={`${m} – wariant B`} value={fmt(exp.metryki_b[m], nd)} tone={exp.zmiana_pct < 0 ? 'good' : 'bad'}
              note={`${fmtPct(exp.zmiana_pct)} względem A`} />
            <Kpi label="MAE A → B" value={`${fmt(exp.metryki_a.MAE, 3)} → ${fmt(exp.metryki_b.MAE, 3)}`} />
            <Kpi label="Produkty z poprawą" value={`${improved} / ${exp.produkty.length}`} />
          </div>
          <VerdictBadge confirmed={exp.potwierdzona}>{exp.werdykt}</VerdictBadge>
        </Card>
      </div>

      <Card
        title="RMSE wariantów A i B"
        info={expBarsInfo(exp, view)}
        actions={<Segmented options={[{ id: 'produkty', label: 'Produkty' }, { id: 'kategorie', label: 'Kategorie' }]} value={view} onChange={setView} ariaLabel="Poziom" />}
      >
        <ChartWithTable
          chart={(
            <ResponsiveContainer height={340}>
              <BarChart data={rows} margin={{ top: 15, right: 18, left: 44, bottom: 75 }}>
                <CartesianGrid />
                <XAxis dataKey="label" />
                <YAxis domain={[0, 'auto']} tickFormatter={(v) => v.toFixed(2)} />
                <Tooltip formatter={(v) => fmt(v, 4)} />
                <Legend />
                <Bar dataKey="RMSE_A" name="Wariant A" fill={VARIANT_COLORS.A} />
                <Bar dataKey="RMSE_B" name="Wariant B" fill={VARIANT_COLORS.B} />
              </BarChart>
            </ResponsiveContainer>
          )}
          columns={[
            { key: 'label', label: view === 'produkty' ? 'Produkt' : 'Kategoria' },
            { key: 'RMSE_A', label: 'RMSE A', align: 'right', render: (v) => fmt(v, 4) },
            { key: 'RMSE_B', label: 'RMSE B', align: 'right', render: (v) => fmt(v, 4) },
            { key: 'zmiana_pct', label: 'Zmiana', align: 'right', render: (v) => fmtPct(v) },
          ]}
          rows={rows}
        />
      </Card>

      <Card title="Koszt koszyka w okresie testowym: rzeczywisty vs wariant A i B" info={expBasketInfo(exp)} subtitle="Suma prognoz 15 produktów (prognozy 1 miesiąc naprzód).">
        <SeriesToggle series={abSeries} state={abToggle} />
        <ResponsiveContainer height={300}>
          <LineChart data={exp.szereg_testowy}>
            <CartesianGrid />
            <XAxis dataKey="data" />
            <YAxis tickFormatter={(v) => v.toFixed(0)} />
            <Tooltip formatter={(v) => `${fmt(v)} zł`} />
            {abSeries.filter((x) => abToggle.isOn(x.id)).map((x) => (
              <Line key={x.id} dataKey={x.id} name={x.label} stroke={x.color} strokeWidth={x.width ?? 2} strokeDasharray={x.dash} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </Card>

      {exp.id === 'E4' && <LagDetail exp={exp} />}
    </div>
  );
}

function LagDetail({ exp }) {
  const names = Object.keys(exp.profil_korelacji);
  const [prod, setProd] = useState(names.includes('Koszyk (suma)') ? 'Koszyk (suma)' : names[0]);
  const profile = exp.profil_korelacji[prod].map((r) => ({ ...r, lagLabel: String(r.lag) }));
  return (
    <div className="research-grid-2">
      <Card
        title="Profil korelacji opóźnień (tylko zbiór treningowy)"
        info={lagProfileInfo(exp, prod)}
        subtitle="Korelacja zmiany ceny produktu w miesiącu t ze zmianą ceny paliwa w t−k."
        actions={<Select value={prod} onChange={setProd} options={names} />}
      >
        <ResponsiveContainer height={300}>
          <BarChart data={profile} margin={{ top: 15, right: 18, left: 44, bottom: 30 }}>
            <CartesianGrid />
            <XAxis dataKey="lagLabel" />
            <YAxis domain={zeroDomain(profile.flatMap((r) => [r.ON, r.Pb95]))} tickFormatter={(v) => v.toFixed(2)} />
            <ReferenceLine y={0} stroke="#94A3B8" />
            <Tooltip labelFormatter={(l) => `Opóźnienie ${l} mies.`} formatter={(v) => fmt(v, 3)} />
            <Legend />
            <Bar dataKey="ON" name="Olej napędowy" fill={FUEL_COLORS.ON} />
            <Bar dataKey="Pb95" name="Benzyna Pb95" fill={FUEL_COLORS.Pb95} />
          </BarChart>
        </ResponsiveContainer>
      </Card>
      <Card title="Opóźnienia: kandydaci z EDA vs dobór na zbiorze treningowym" info={lagTableInfo(exp)}>
        <SimpleTable
          columns={[
            { key: 'nazwa_krotka', label: 'Produkt' },
            { key: 'paliwo_eda', label: 'EDA', render: (v, r) => `${v === 'ONEkodiesel' ? 'ON' : v}, ${r.lag_eda} m.` },
            { key: 'paliwo_train', label: 'Train', render: (v, r) => `${v === 'ONEkodiesel' ? 'ON' : v}, ${r.lag_train} m.` },
            { key: 'korelacja_train', label: 'r (train)', align: 'right', render: (v) => fmt(v, 3) },
          ]}
          rows={exp.porownanie_z_eda}
        />
        <p className="research-text muted">
          Dobór na danych treningowych wskazał te same opóźnienia co EDA, ale silne korelacje z okresu szoku 2022 r.
          nie przełożyły się na lepsze prognozy w spokojniejszym okresie testowym (przeuczenie).
        </p>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ 6. Prognoza */
export function ForecastSection({ forecast, isDarkMode }) {
  const keys = Object.keys(forecast.scenariusze);
  const [scenario, setScenario] = useState(keys[0]);
  const [history, setHistory] = useState('36');
  const sc = forecast.scenariusze[scenario];
  const forecastSeries = [
    { id: 'pi', label: '95% przedział predykcji', color: MODEL_COLORS.M4, kind: 'area' },
    { id: 'rzeczywisty', label: 'Rzeczywisty', color: actualColor(isDarkMode), width: 3 },
    { id: 'prognoza', label: `SARIMAX – ${sc.label}`, color: MODEL_COLORS.M4, dash: '6 4' },
    { id: 'sarima', label: 'SARIMA (M3)', color: MODEL_COLORS.M3, dash: '2 4' },
  ];
  const forecastToggle = useSeriesToggle(forecastSeries.map((x) => x.id));

  const data = useMemo(() => {
    const hist = forecast.koszyk_historyczny.slice(history === 'ALL' ? 0 : -Number(history));
    const rows = hist.map((h) => ({ data: h.data, rzeczywisty: h.koszt }));
    const last = rows[rows.length - 1];
    last.prognoza = last.rzeczywisty;
    last.dolna = last.rzeczywisty;
    last.gorna = last.rzeczywisty;
    const sarima = Object.fromEntries(forecast.sarima_koszyk.map((r) => [r.data, r.prognoza]));
    sc.koszyk.forEach((r) => rows.push({ data: r.data, prognoza: r.prognoza, dolna: r.dolna, gorna: r.gorna, sarima: sarima[r.data] }));
    return rows;
  }, [forecast, sc, history]);

  const changes = forecast.zmiany_produktow.map((r) => ({ ...r, kolor: r.zmiana_pct < 0 ? DIVERGING.better : DIVERGING.worse }));
  const end = sc.koszyk[sc.koszyk.length - 1];
  const lastHist = forecast.koszyk_historyczny[forecast.koszyk_historyczny.length - 1];
  const spread = Math.max(...keys.map((k) => forecast.scenariusze[k].koszyk.at(-1).prognoza))
    - Math.min(...keys.map((k) => forecast.scenariusze[k].koszyk.at(-1).prognoza));

  return (
    <Section
      id="sec-res-forecast"
      eyebrow="Prognoza scenariuszowa"
      title={`Koszt koszyka ${forecast.okres[0]} – ${forecast.okres[1]}`}
      description={`${forecast.model}. Scenariusze ceny ON od ${forecast.okres[0]} (ostatnia mediana: ${fmt(forecast.ostatnia_cena_on, 3)} zł/l).`}
    >
      <div className="research-filter-row">
        <Segmented options={keys.map((k) => ({ id: k, label: forecast.scenariusze[k].label }))} value={scenario} onChange={setScenario} ariaLabel="Scenariusz" />
        <Segmented options={[{ id: '36', label: 'Historia 36 m.' }, { id: 'ALL', label: 'Cała historia' }]} value={history} onChange={setHistory} ariaLabel="Zakres historii" />
      </div>
      <div className="research-kpi-grid">
        <Kpi label={`Koszyk ${lastHist.data}`} value={fmt(lastHist.koszt)} unit=" zł" />
        <Kpi label={`Prognoza ${end.data}`} value={fmt(end.prognoza)} unit=" zł" note={`95% PI: ${fmt(end.dolna, 0)}–${fmt(end.gorna, 0)} zł`} />
        <Kpi label="Koszyki za 100 zł" value={`${fmt(lastHist.koszyki_za_100zl, 3)} → ${fmt(end.koszyki_za_100zl, 3)}`} note="siła nabywcza 100 zł" />
        <Kpi label="Rozrzut między scenariuszami ON" value={fmt(spread)} unit=" zł" note="w 12.2027 – wpływ paliw w modelu jest znikomy" />
      </div>

      <Card title="Koszt koszyka: historia i prognoza" info={forecastInfo(forecast, sc)} subtitle="Pasmo: 95% przedział predykcji (suma przedziałów produktów – szacunek ostrożny). Linia kropkowana: SARIMA bez paliw (M3). Ukryj pasmo, aby zobaczyć różnice między liniami w większej skali.">
        <SeriesToggle series={forecastSeries} state={forecastToggle} />
        <ResponsiveContainer height={360}>
          <ComposedChart data={data}>
            <CartesianGrid />
            <XAxis dataKey="data" />
            <YAxis tickFormatter={(v) => v.toFixed(0)} />
            <Tooltip formatter={(v) => `${fmt(v)} zł`} />
            {forecastToggle.isOn('pi') && <Area dataKey="gorna" lowerKey="dolna" fill={MODEL_COLORS.M4} fillOpacity={0.18} name="95% PI" />}
            {forecastToggle.isOn('rzeczywisty') && <Line dataKey="rzeczywisty" name="Rzeczywisty" stroke={actualColor(isDarkMode)} strokeWidth={2.6} />}
            {forecastToggle.isOn('prognoza') && <Line dataKey="prognoza" name={`SARIMAX – ${sc.label}`} stroke={MODEL_COLORS.M4} strokeWidth={2.4} strokeDasharray="6 4" />}
            {forecastToggle.isOn('sarima') && <Line dataKey="sarima" name="SARIMA (M3)" stroke={MODEL_COLORS.M3} strokeDasharray="2 4" />}
          </ComposedChart>
        </ResponsiveContainer>
      </Card>

      <div className="research-grid-2">
        <Card title="Prognozowana zmiana cen produktów (10.2026 → 12.2027)" info={productChangesInfo(forecast)} subtitle="Scenariusz bazowy (ON bez zmian).">
          <ChartWithTable
            chart={(
              <ResponsiveContainer height={340}>
                <BarChart data={changes} margin={{ top: 15, right: 18, left: 44, bottom: 70 }}>
                  <CartesianGrid />
                  <XAxis dataKey="Produkt" />
                  <YAxis domain={zeroDomain(changes.map((c) => c.zmiana_pct))} tickFormatter={(v) => `${v.toFixed(0)}%`} />
                  <ReferenceLine y={0} stroke="#94A3B8" />
                  <Tooltip formatter={(v) => fmtPct(v)} />
                  <Bar dataKey="zmiana_pct" name="Zmiana ceny" colorKey="kolor" fill={DIVERGING.better} />
                </BarChart>
              </ResponsiveContainer>
            )}
            columns={[
              { key: 'Produkt', label: 'Produkt' },
              { key: 'cena_2026_10', label: '10.2026', align: 'right', render: (v) => fmt(v) },
              { key: 'prognoza_2027_12', label: '12.2027', align: 'right', render: (v) => fmt(v) },
              { key: 'zmiana_pct', label: 'Zmiana', align: 'right', render: (v) => fmtPct(v) },
            ]}
            rows={changes}
          />
        </Card>
        <Card title="Współczynniki cech ON w SARIMAX" info={coefficientsInfo(forecast)} subtitle="Efekt w zł wzrostu ceny ON o 10% (β·10); p < 0,05 wyróżnione.">
          <SimpleTable
            columns={[
              { key: 'Produkt', label: 'Produkt' },
              { key: 'efekt_10pct_zl', label: 'Efekt +10% ON', align: 'right', render: (v) => `${fmt(v, 3)} zł` },
              { key: 'p_zmiana', label: 'p (zmiana)', align: 'right', render: (v) => <span className={v < 0.05 ? 'cell-best' : ''}>{fmt(v, 3)}</span> },
              { key: 'p_zmiennosc', label: 'p (zmienność)', align: 'right', render: (v) => <span className={v < 0.05 ? 'cell-best' : ''}>{fmt(v, 3)}</span> },
            ]}
            rows={forecast.wspolczynniki_on}
          />
        </Card>
      </div>
      <p className="research-text muted">
        Ograniczenia: prognozy są warunkowe względem scenariusza ON; dolne granice przedziałów mogą być ujemne
        ({forecast.ujemne_dolne_granice} przypadków dla produktów); korelacje nie dowodzą przyczynowości.
      </p>
    </Section>
  );
}

/* ------------------------------------------------------------------ 7. Wnioski */
export function ConclusionsSection({ models, experiments, forecast }) {
  const res = Object.fromEntries(models.wyniki.map((m) => [m.Model, m]));
  const best = [...models.wyniki].sort((a, b) => a.RMSE - b.RMSE)[0];
  const exps = Object.fromEntries(experiments.eksperymenty.map((e) => [e.id, e]));
  const fu = experiments.przydatnosc_paliw;
  const sig = forecast.wspolczynniki_on.filter((w) => w.p_zmiana < 0.05).map((w) => w.Produkt);

  return (
    <Section id="sec-res-conclusions" eyebrow="Wnioski" title="Co wynika z eksperymentów">
      <Card>
        <ol className="research-list numbered">
          <li>
            Najlepszy model to <strong>{best.Model} ({best.nazwa})</strong> – RMSE {fmt(best.RMSE, 4)} zł, czyli {fmtPct((best.RMSE / res.M0.RMSE - 1) * 100)} względem
            modelu naiwnego. Kryterium sukcesu projektu (pokonanie M0) {best.RMSE < res.M0.RMSE ? 'zostało spełnione' : 'nie zostało spełnione'}.
          </li>
          <li>
            <strong>H1 (paliwa poprawiają prognozy): odrzucona.</strong> Dodanie cech paliwowych zmienia RMSE o {fmtPct(fu[0].zmiana_pct)} w regresji
            i o {fmtPct(fu[1].zmiana_pct)} w SARIMAX. Zmienność cen paliw (E5) również pogarsza wynik ({fmtPct(exps.E5.zmiana_pct)}).
            {sig.length ? ` Istotny statystycznie (p<0,05) wpływ zmiany ceny ON wykryto tylko dla: ${sig.join(', ')}.` : ''}
          </li>
          <li>
            <strong>H2 (opóźnienia): częściowo.</strong> Dobór na zbiorze treningowym potwierdził opóźnienia z EDA (np. cukier – ON 5 m.,
            cebula – Pb95 12 m.), ale model z nimi był gorszy ({fmtPct(exps.E4.zmiana_pct)}) – zależność z okresu szoku 2022 nie utrzymała się w 2025–2026.
          </li>
          <li>
            <strong>H3 (sezonowość): potwierdzona dla SARIMAX</strong> ({fmtPct(exps.E2.zmiana_pct)} RMSE), natomiast kodowanie harmoniczne miesiąca
            w regresji (E1) nie pomogło ({fmtPct(exps.E1.zmiana_pct)}). Osobne modele dla kategorii (E3) były gorsze ({fmtPct(exps.E3.zmiana_pct)}) – za mało danych na kategorię.
          </li>
          <li>
            Prognoza SARIMAX: koszt koszyka {fmt(forecast.scenariusze.stala.koszyk[0].prognoza)} zł w {forecast.okres[0]} i {fmt(forecast.scenariusze.stala.koszyk.at(-1).prognoza)} zł
            w {forecast.okres[1]}; scenariusze ceny ON praktycznie nie zmieniają wyniku.
          </li>
        </ol>
      </Card>
    </Section>
  );
}
