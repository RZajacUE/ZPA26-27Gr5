"""Prognoza scenariuszowa cen produktów i kosztu koszyka (11.2026 – 12.2027).

Model SARIMAX (specyfikacja M4) dopasowany na całej historii, z trzema scenariuszami
ceny oleju napędowego (stały trend miesięczny od 11.2026: 0%, −2%, +2% m/m). Dla porównania
liczona jest też prognoza SARIMA (M3, bez paliw). Przedziały 95% dla koszyka są
sumą przedziałów produktów – to oszacowanie ostrożne (zakłada pełną korelację błędów).
"""
from __future__ import annotations

import warnings

import numpy as np
import pandas as pd
from statsmodels.tools.sm_exceptions import ConvergenceWarning
from statsmodels.tsa.statespace.sarimax import SARIMAX

from . import config as C
from . import models as M
from .features import fuel_wide


def scenario_exog(fuel_monthly: pd.DataFrame, trend_pct: float, dates: pd.DatetimeIndex):
    diesel = fuel_wide(fuel_monthly)[C.EXOG_FUEL]
    steps = np.arange(1, len(dates) + 1)
    future = pd.Series(diesel.iloc[-1] * (1 + trend_pct / 100) ** steps, index=dates)
    path = pd.concat([diesel, future])
    change = path.pct_change() * 100
    return pd.DataFrame({
        f"{C.EXOG_FUEL}_zmiana_lag_1": change.shift(1),
        f"{C.EXOG_FUEL}_zmiennosc_3m_lag_1": change.rolling(3).std().shift(1),
    }).loc[dates], path


def _fit(y, exog):
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", ConvergenceWarning)
        warnings.simplefilter("ignore", UserWarning)
        return SARIMAX(y, exog=exog, order=C.SARIMA_ORDER, seasonal_order=C.SARIMA_SEASONAL_ORDER).fit(
            disp=False, maxiter=500)


def run(features: pd.DataFrame, fuel_monthly: pd.DataFrame, verbose: bool = True) -> dict:
    prices, exog = M.sarimax_inputs(features)
    dates = pd.date_range(C.FORECAST_START, C.FORECAST_END, freq="MS")

    fitted_x = {p: _fit(prices[p], exog) for p in prices.columns}
    fitted_plain = {p: _fit(prices[p], None) for p in prices.columns}

    scenarios = {}
    for key, sc in C.FUEL_SCENARIOS.items():
        ex, diesel_path = scenario_exog(fuel_monthly, sc["trend_pct"], dates)
        mean, low, high = {}, {}, {}
        for p, res in fitted_x.items():
            fc = res.get_forecast(steps=len(dates), exog=ex)
            ci = fc.conf_int(alpha=0.05)
            mean[p], low[p], high[p] = fc.predicted_mean.values, ci.iloc[:, 0].values, ci.iloc[:, 1].values
        mean, low, high = (pd.DataFrame(d, index=dates) for d in (mean, low, high))
        scenarios[key] = {
            "label": sc["label"],
            "trend_pct": sc["trend_pct"],
            "sciezka_on": [{"data": d.strftime("%Y-%m"), "cena": float(diesel_path.loc[d])} for d in dates],
            "cena_on": float(diesel_path.iloc[-1]),
            "koszyk": [{"data": d.strftime("%Y-%m"), "prognoza": float(mean.loc[d].sum()),
                        "dolna": float(low.loc[d].sum()), "gorna": float(high.loc[d].sum()),
                        "koszyki_za_100zl": float(100 / mean.loc[d].sum())} for d in dates],
            "produkty": {C.SHORT_NAMES[p]: [{"data": d.strftime("%Y-%m"), "prognoza": float(mean.loc[d, p]),
                                             "dolna": float(low.loc[d, p]), "gorna": float(high.loc[d, p])}
                                            for d in dates] for p in prices.columns},
        }

    sarima = pd.DataFrame({p: res.get_forecast(steps=len(dates)).predicted_mean.values
                           for p, res in fitted_plain.items()}, index=dates)

    last = prices.iloc[-1]
    base = scenarios["stala"]
    end_prices = {C.SHORT_NAMES[p]: base["produkty"][C.SHORT_NAMES[p]][-1]["prognoza"] for p in prices.columns}
    changes = [{"Produkt": C.SHORT_NAMES[p], "kategoria": C.CATEGORIES[p], "cena_2026_10": float(last[p]),
                "prognoza_2027_12": end_prices[C.SHORT_NAMES[p]],
                "zmiana_pct": (end_prices[C.SHORT_NAMES[p]] / last[p] - 1) * 100} for p in prices.columns]

    hist_basket = prices.sum(axis=1)
    out = {
        "model": "SARIMAX(1,1,1)(1,0,0)[12] + zmiany ceny ON (M4)",
        "okres": [dates[0].strftime("%Y-%m"), dates[-1].strftime("%Y-%m")],
        "ostatnia_cena_on": float(fuel_wide(fuel_monthly)[C.EXOG_FUEL].iloc[-1]),
        "koszyk_historyczny": [{"data": d.strftime("%Y-%m"), "koszt": float(v), "koszyki_za_100zl": float(100 / v)}
                               for d, v in hist_basket.items()],
        "scenariusze": scenarios,
        "sarima_koszyk": [{"data": d.strftime("%Y-%m"), "prognoza": float(sarima.loc[d].sum())} for d in dates],
        "zmiany_produktow": sorted(changes, key=lambda r: r["zmiana_pct"]),
        "ujemne_dolne_granice": int(sum(
            (pd.DataFrame({k: [r["dolna"] for r in v] for k, v in base["produkty"].items()}) < 0).sum())),
        # Współczynniki cech paliwowych w SARIMAX – bezpośrednia odpowiedź na pytanie o wpływ ON
        "wspolczynniki_on": [{
            "Produkt": C.SHORT_NAMES[p], "kategoria": C.CATEGORIES[p],
            "beta_zmiana": float(res.params[M.SARIMAX_EXOG[0]]), "p_zmiana": float(res.pvalues[M.SARIMAX_EXOG[0]]),
            "beta_zmiennosc": float(res.params[M.SARIMAX_EXOG[1]]), "p_zmiennosc": float(res.pvalues[M.SARIMAX_EXOG[1]]),
            # efekt w zł zmiany ceny ON o 10% (beta · 10 punktów procentowych)
            "efekt_10pct_zl": float(res.params[M.SARIMAX_EXOG[0]] * 10),
        } for p, res in fitted_x.items()],
    }
    if verbose:
        for k, sc in scenarios.items():
            print(f"[forecast] {sc['label']}: koszyk 2027-12 = {sc['koszyk'][-1]['prognoza']:.2f} zł "
                  f"(95%: {sc['koszyk'][-1]['dolna']:.2f}–{sc['koszyk'][-1]['gorna']:.2f})")
    return out
