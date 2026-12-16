import { useEffect, useState } from 'react';
import { calculateMedian, getEarningsForDate } from './gusBdlApi';

/**
 * Dostęp do danych przygotowanych przez pipeline Pythona (`python -m src.pipeline.run_all`).
 * Pliki JSON leżą w public/data/processed/ i są serwowane przez Vite pod /data/processed/.
 *
 *  - dashboard.json   – miesięczne ceny paliw i 15 produktów GUS, koszyk, indeksy kategorii
 *  - models.json      – porównanie modeli M0–M4 (walk-forward 2025-01 – 2026-10)
 *  - experiments.json – eksperymenty E1–E5 + przydatność cech paliwowych
 *  - forecast.json    – prognoza SARIMAX koszyka 11.2026 – 12.2027 w 3 scenariuszach ceny ON
 *  - quality.json     – automatyczne kontrole jakości danych z preprocessingu
 */
const cache = new Map();

export function loadProcessed(name) {
  if (!cache.has(name)) {
    const promise = fetch(`/data/processed/${name}.json`).then((resp) => {
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      return resp.json();
    });
    promise.catch(() => cache.delete(name));
    cache.set(name, promise);
  }
  return cache.get(name);
}

export function useProcessedData(name) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  useEffect(() => {
    let alive = true;
    loadProcessed(name)
      .then((data) => alive && setState({ data, error: null, loading: false }))
      .catch((err) => alive && setState({
        data: null,
        loading: false,
        error: `Nie udało się wczytać /data/processed/${name}.json (${err.message}). Uruchom: python -m src.pipeline.run_all`,
      }));
    return () => { alive = false; };
  }, [name]);
  return state;
}

// ---------------------------------------------------------------------------------- GUS
export const GUS_FREQUENCIES = [
  { id: 'MONTHS', label: 'Miesiące', hint: 'Notowania miesięczne GUS (94 miesiące)' },
  { id: 'QUARTERS', label: 'Kwartały', hint: 'Średnia z 3 miesięcy' },
  { id: 'YEARS', label: 'Lata', hint: 'Średnia roczna' },
];

export const GUS_CATEGORY_FILTERS = [
  { id: 'ALL', label: 'Pełny koszyk (15)', categories: null },
  { id: 'ZBOZA', label: 'Produkty zbożowe', categories: ['Produkty zbożowe'] },
  { id: 'MIESO', label: 'Mięso i wędliny', categories: ['Mięso i wędliny'] },
  { id: 'NABIAL', label: 'Nabiał i jaja', categories: ['Nabiał', 'Jaja'] },
  { id: 'WARZYWA', label: 'Warzywa i owoce', categories: ['Warzywa', 'Owoce'] },
  { id: 'POZOSTALE', label: 'Pozostałe', categories: ['Pozostałe'] },
];

const MONTH_NAMES = ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień',
  'Wrzesień', 'Październik', 'Listopad', 'Grudzień'];

const round = (v, nd = 2) => Math.round(v * 10 ** nd) / 10 ** nd;

/** Lista produktów koszyka w formacie używanym przez widoki GUS. */
export function gusProductsFromDashboard(dashboard, filterId = 'ALL') {
  if (!dashboard) return [];
  const filter = GUS_CATEGORY_FILTERS.find((f) => f.id === filterId) || GUS_CATEGORY_FILTERS[0];
  return dashboard.produkty
    .filter((p) => !filter.categories || filter.categories.includes(p.kategoria))
    .map((p) => ({ id: p.id, name: p.nazwa, category: p.kategoria, unit: `zł / ${p.nazwa.split(' za ')[1] || 'szt.'}` }));
}

/**
 * Buduje okresy („chunki”) koszyka z rzeczywistych miesięcznych cen GUS – ten sam kształt,
 * który wcześniej zwracał generator demonstracyjny, więc wszystkie widoki GUS działają bez zmian.
 */
export function buildRealBasketChunks(dashboard, { startDate, endDate, frequency = 'MONTHS', basketFilter = 'ALL' }) {
  const activeProducts = gusProductsFromDashboard(dashboard, basketFilter);
  if (!dashboard || activeProducts.length === 0) return { chunks: [], summary: {}, activeProducts };

  const start = (startDate || '2019-01').slice(0, 7);
  const end = (endDate || '2099-12').slice(0, 7);
  const months = dashboard.szereg_miesieczny.filter((r) => r.data >= start && r.data <= end);
  if (months.length === 0) return { chunks: [], summary: {}, activeProducts };

  const keyOf = (ym) => {
    const [y, m] = ym.split('-').map(Number);
    if (frequency === 'YEARS') return `${y}`;
    if (frequency === 'QUARTERS') return `${y}-Q${Math.ceil(m / 3)}`;
    return ym;
  };
  const groups = new Map();
  months.forEach((r) => {
    const k = keyOf(r.data);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  });

  const chunks = [];
  let base = null;
  let prevNet = null;
  [...groups.entries()].forEach(([key, rows], i) => {
    const productPrices = {};
    activeProducts.forEach((p) => {
      productPrices[p.id] = round(rows.reduce((s, r) => s + r[p.id], 0) / rows.length);
    });
    const values = Object.values(productPrices);
    const basketTotal = round(values.reduce((a, b) => a + b, 0));
    if (base === null) base = basketTotal;
    const first = rows[0].data;
    const dateObj = new Date(Number(first.slice(0, 4)), Number(first.slice(5, 7)) - 1, 1);
    const earnings = getEarningsForDate(dateObj);
    const monthlyBasketEstimate = round(basketTotal * 4);
    const label = frequency === 'YEARS' ? `Rok ${key}`
      : frequency === 'QUARTERS' ? `${key.split('-')[1]} ${key.split('-')[0]}`
        : `${MONTH_NAMES[dateObj.getMonth()]} ${dateObj.getFullYear()}`;
    const onAvg = rows.reduce((s, r) => s + (r.ONEkodiesel || 0), 0) / rows.length;
    const pbAvg = rows.reduce((s, r) => s + (r.Pb95 || 0), 0) / rows.length;

    chunks.push({
      _id: `gus_chunk_${i + 1}`,
      chunkIndex: i + 1,
      date: `${first}-01`,
      period: key,
      dateObj,
      label,
      frequency,
      basketTotal,
      weakMedianPrice: round(calculateMedian(values)),
      meanPrice: round(basketTotal / values.length),
      minPrice: Math.min(...values),
      maxPrice: Math.max(...values),
      percentChange: round(((basketTotal - base) / base) * 100, 1),
      productPrices,
      productsCount: activeProducts.length,
      earnings,
      budgetSharePercent: round((monthlyBasketEstimate / earnings.net) * 100, 1),
      workHoursForBasket: round(basketTotal / earnings.hourlyWage, 1),
      earningsChangeMom: prevNet ? round(((earnings.net - prevNet) / prevNet) * 100, 1) : 0,
      monthlyBasketEstimate,
      fuelON: round(onAvg, 3),
      fuelPb95: round(pbAvg, 3),
    });
    prevNet = earnings.net;
  });

  const firstC = chunks[0];
  const lastC = chunks[chunks.length - 1];
  const medians = chunks.map((c) => c.weakMedianPrice);
  const bread = activeProducts.find((p) => p.id === 'Chleb') || activeProducts[0];
  const startNet = firstC.earnings.net;
  const endNet = lastC.earnings.net;
  const totalEarningsGrowthPct = round(((endNet - startNet) / startNet) * 100, 1);

  const summary = {
    startBasketTotal: firstC.basketTotal,
    endBasketTotal: lastC.basketTotal,
    totalPercentChange: lastC.percentChange,
    avgWeakMedian: round(medians.reduce((a, b) => a + b, 0) / medians.length),
    highestMedian: Math.max(...medians),
    lowestMedian: Math.min(...medians),
    totalChunks: chunks.length,
    activeProductsCount: activeProducts.length,
    fuelGrowthPct: round(((lastC.fuelON - firstC.fuelON) / firstC.fuelON) * 100, 1),
    foodGrowthPct: round(((lastC.productPrices[bread.id] - firstC.productPrices[bread.id]) / firstC.productPrices[bread.id]) * 100, 1),
    startNetSalary: startNet,
    endNetSalary: endNet,
    totalEarningsGrowthPct,
    latestBudgetShare: lastC.budgetSharePercent,
    latestWorkHours: lastC.workHoursForBasket,
    realWageVsInflationDiff: round(totalEarningsGrowthPct - lastC.percentChange, 1),
    source: 'GUS – ceny detaliczne 15 produktów (data/processed), paliwa: mediany miesięczne ORLEN',
  };
  return { chunks, summary, activeProducts };
}
