"""Eksperymenty z LAB6 (arkusz „ZPA – zadania i obowiązki”, team-log spotkanie 9).

Każdy eksperyment ma: hipotezę, warunki (ten sam podział, ta sama metryka, zmiana
dokładnie jednej rzeczy), pomiar i wniosek. Kryterium sukcesu ustalono z góry:
wariant B musi obniżyć RMSE o co najmniej 5% względem wariantu A.

E1 – analiza harmoniczna (numer miesiąca vs sin/cos)                  – Michał
E2 – sezonowość w SARIMAX (bez vs z komponentem rocznym)               – Daniel
E3 – regresja według kategorii (model wspólny vs osobne modele)        – Remek
E4 – dobór opóźnień cen paliw (lag 1 vs lag dobrany na zbiorze train)
E5 – przydatność zmienności cen paliw (bez vs z cechą zmienności)
"""
from __future__ import annotations

import numpy as np
import pandas as pd

from . import config as C
from . import models as M


def _verdict(a: float, b: float) -> dict:
    change = (b - a) / a * 100
    ok = change <= -C.SUCCESS_THRESHOLD_PCT
    return {
        "zmiana_pct": change,
        "potwierdzona": bool(ok),
        "werdykt": "Hipoteza potwierdzona" if ok else "Hipoteza odrzucona",
    }


def _per_product_compare(pred_a: pd.DataFrame, pred_b: pd.DataFrame) -> list[dict]:
    a = M.per_product_metrics(pred_a).set_index("Produkt")
    b = M.per_product_metrics(pred_b).set_index("Produkt")
    rows = []
    for prod in a.index:
        rows.append({
            "Produkt": prod,
            "nazwa_krotka": C.SHORT_NAMES[prod],
            "kategoria": C.CATEGORIES[prod],
            "RMSE_A": a.loc[prod, "RMSE"],
            "RMSE_B": b.loc[prod, "RMSE"],
            "zmiana_pct": (b.loc[prod, "RMSE"] - a.loc[prod, "RMSE"]) / a.loc[prod, "RMSE"] * 100,
        })
    return rows


def _per_category_compare(pred_a: pd.DataFrame, pred_b: pd.DataFrame) -> list[dict]:
    rows = []
    for cat in sorted(set(C.CATEGORIES.values())):
        prods = [p for p, c in C.CATEGORIES.items() if c == cat]
        ma = M.metrics(*pred_a.loc[pred_a["Produkt"].isin(prods), ["cena", "prognoza"]].T.values)
        mb = M.metrics(*pred_b.loc[pred_b["Produkt"].isin(prods), ["cena", "prognoza"]].T.values)
        rows.append({"kategoria": cat, "RMSE_A": ma["RMSE"], "RMSE_B": mb["RMSE"],
                     "zmiana_pct": (mb["RMSE"] - ma["RMSE"]) / ma["RMSE"] * 100})
    return rows


def _package(eid, tytul, cel, hipoteza, wariant_a, wariant_b, owner, pred_a, pred_b,
             metric="RMSE", extra=None) -> dict:
    ma, mb = M.evaluate(pred_a), M.evaluate(pred_b)
    res = {
        "id": eid,
        "tytul": tytul,
        "cel": cel,
        "hipoteza": hipoteza,
        "wariant_a": wariant_a,
        "wariant_b": wariant_b,
        "odpowiedzialny": owner,
        "kryterium": f"Spadek {'średniego RMSE dla produktów' if metric == 'RMSE_sr_produkt' else 'RMSE'} o min. {C.SUCCESS_THRESHOLD_PCT:.0f}%",
        "metryka": metric,
        "metryki_a": ma,
        "metryki_b": mb,
        **_verdict(ma[metric], mb[metric]),
        "produkty": _per_product_compare(pred_a, pred_b),
        "kategorie": _per_category_compare(pred_a, pred_b),
        "szereg_testowy": _test_series(pred_a, pred_b),
    }
    if extra:
        res.update(extra)
    return res


def _test_series(pred_a: pd.DataFrame, pred_b: pd.DataFrame) -> list[dict]:
    """Koszt koszyka w okresie testowym: rzeczywisty vs wariant A vs wariant B."""
    a = pred_a.groupby("data")[["cena", "prognoza"]].sum()
    b = pred_b.groupby("data")["prognoza"].sum()
    return [{"data": d.strftime("%Y-%m"), "rzeczywisty": a.loc[d, "cena"], "A": a.loc[d, "prognoza"], "B": b.loc[d]}
            for d in a.index]


# ----------------------------------------------------------------------------- E1
def experiment_harmonic(df, train, test) -> dict:
    num_a = M.M2_FEATURES["numeric"]
    num_b = [c for c in num_a if c != "miesiac"] + ["miesiac_sin", "miesiac_cos"]
    cat = M.FOOD_CATEGORICAL
    pa = M.predict_regression(df, train, test, num_a, cat)
    pb = M.predict_regression(df, train, test, num_b, cat)
    return _package(
        "E1", "Analiza harmoniczna",
        "Sprawdzenie, czy cykliczne kodowanie miesiąca poprawia dokładność regresji.",
        "Kodowanie harmoniczne (sin/cos) lepiej odwzoruje sezonowość cen żywności, szczególnie warzyw i owoców.",
        "Regresja M2 z numerem miesiąca (1–12)", "Regresja M2 z sin(2πm/12) i cos(2πm/12)", "Michał", pa, pb,
    )


# ----------------------------------------------------------------------------- E2
def experiment_seasonality(prices, exog) -> dict:
    pa = M.predict_sarimax(prices, exog, seasonal_order=(0, 0, 0, 0))
    pb = M.predict_sarimax(prices, exog, seasonal_order=C.SARIMA_SEASONAL_ORDER)
    return _package(
        "E2", "Sezonowość w SARIMAX",
        "Sprawdzenie, czy uwzględnienie sezonowości rocznej poprawia dokładność prognoz.",
        "Komponent sezonowy o okresie 12 miesięcy zmniejszy błędy prognoz cen żywności.",
        "SARIMAX(1,1,1) bez sezonowości + ON", "SARIMAX(1,1,1)(1,0,0)[12] + ON", "Daniel", pa, pb,
    )


# ----------------------------------------------------------------------------- E3
def experiment_per_category(df, train, test) -> dict:
    num, cat = M.M2_FEATURES["numeric"], M.FOOD_CATEGORICAL
    pa = M.predict_regression(df, train, test, num, cat)
    pb = M.predict_regression(df, train, test, num, cat, groups="kategoria")
    return _package(
        "E3", "Regresja według kategorii produktów",
        "Sprawdzenie, czy osobne modele dla kategorii produktów poprawiają dokładność prognoz.",
        "Modele dopasowane do kategorii będą dokładniejsze ze względu na różną dynamikę cen i zależność od paliw.",
        "Jeden wspólny model regresji (M2) dla 15 produktów", "Osobny model regresji (M2) dla każdej z 7 kategorii",
        "Remek", pa, pb, metric="RMSE_sr_produkt",
    )


# ----------------------------------------------------------------------------- E4
def lag_correlations(df: pd.DataFrame, train_mask) -> pd.DataFrame:
    """Korelacja zmiany ceny produktu (t) ze zmianą ceny paliwa opóźnioną o k – tylko zbiór treningowy."""
    rows = []
    tr = df.loc[train_mask]
    for prod, g in tr.groupby("Produkt"):
        for fuel in ["ONEkodiesel", "Pb95"]:
            for k in range(1, C.MAX_FUEL_LAG + 1):
                r = g["cel_log_zmiana"].corr(g[f"{fuel}_zmiana_lag_{k}"])
                rows.append({"Produkt": prod, "paliwo": fuel, "lag": k, "korelacja": r})
    # koszyk: suma cen
    basket = tr.groupby("data").agg(cena=("cena", "sum"), cena_lag_1=("cena_lag_1", "sum"))
    basket_change = np.log(basket["cena"] / basket["cena_lag_1"])
    fuel_cols = tr.groupby("data").first()
    for fuel in ["ONEkodiesel", "Pb95"]:
        for k in range(1, C.MAX_FUEL_LAG + 1):
            rows.append({"Produkt": "KOSZYK", "paliwo": fuel, "lag": k,
                         "korelacja": basket_change.corr(fuel_cols[f"{fuel}_zmiana_lag_{k}"])})
    return pd.DataFrame(rows)


def experiment_lags(df, train, test) -> dict:
    corr = lag_correlations(df, train)
    best = (corr.loc[corr["Produkt"] != "KOSZYK"].assign(abs_r=lambda x: x["korelacja"].abs())
            .sort_values("abs_r", ascending=False).groupby("Produkt").head(1).set_index("Produkt"))

    df = df.copy()
    df["paliwo_zmiana_dobrane"] = np.nan
    for prod, row in best.iterrows():
        m = df["Produkt"] == prod
        df.loc[m, "paliwo_zmiana_dobrane"] = df.loc[m, f"{row['paliwo']}_zmiana_lag_{int(row['lag'])}"]

    base = M.M1_FEATURES["numeric"]
    cat = M.FOOD_CATEGORICAL
    pa = M.predict_regression(df, train, test, base + [f"{C.EXOG_FUEL}_zmiana_lag_1"], cat)
    pb = M.predict_regression(df, train, test, base + ["paliwo_zmiana_dobrane"], cat)

    selected = [{"Produkt": p, "nazwa_krotka": C.SHORT_NAMES[p], "paliwo": r["paliwo"], "lag": int(r["lag"]),
                 "korelacja": r["korelacja"]} for p, r in best.iterrows()]
    basket_best = corr.loc[corr["Produkt"] == "KOSZYK"].assign(abs_r=lambda x: x["korelacja"].abs()).sort_values(
        "abs_r", ascending=False).iloc[0]
    selected.append({"Produkt": "KOSZYK", "nazwa_krotka": "Koszyk (suma)", "paliwo": basket_best["paliwo"],
                     "lag": int(basket_best["lag"]), "korelacja": basket_best["korelacja"]})

    eda = []
    for c in C.EDA_CANDIDATE_LAGS:
        r = corr.loc[(corr["Produkt"] == c["produkt"]) & (corr["paliwo"] == c["paliwo"]) & (corr["lag"] == c["lag"]), "korelacja"]
        sel = next(s for s in selected if s["Produkt"] == c["produkt"])
        eda.append({"Produkt": c["produkt"], "nazwa_krotka": C.SHORT_NAMES.get(c["produkt"], "Koszyk (suma)"),
                    "paliwo_eda": c["paliwo"], "lag_eda": c["lag"],
                    "korelacja_eda_train": float(r.iloc[0]) if len(r) else None,
                    "paliwo_train": sel["paliwo"], "lag_train": sel["lag"], "korelacja_train": sel["korelacja"]})

    lag_profile = {}
    for prod, g in corr.groupby("Produkt"):
        name = C.SHORT_NAMES.get(prod, "Koszyk (suma)")
        lag_profile[name] = [
            {"lag": int(k), "ON": float(g.loc[(g["paliwo"] == "ONEkodiesel") & (g["lag"] == k), "korelacja"].iloc[0]),
             "Pb95": float(g.loc[(g["paliwo"] == "Pb95") & (g["lag"] == k), "korelacja"].iloc[0])}
            for k in range(1, C.MAX_FUEL_LAG + 1)
        ]

    return _package(
        "E4", "Dobór opóźnień cen paliw",
        "Sprawdzenie, czy dostosowanie opóźnień czasowych cen paliw poprawia dokładność prognoz.",
        "Opóźnienia dobrane indywidualnie dla produktów lepiej wykorzystają informację o cenach paliw.",
        "Regresja M1 + zmiana ceny ON z opóźnieniem 1 miesiąca",
        "Regresja M1 + zmiana ceny paliwa (ON/Pb95) z opóźnieniem 1–12 dobranym na zbiorze train (max |r|)",
        "do ustalenia", pa, pb,
        extra={"dobrane_opoznienia": selected, "porownanie_z_eda": eda, "profil_korelacji": lag_profile},
    )


# ----------------------------------------------------------------------------- E5
def experiment_volatility(df, train, test) -> dict:
    num_a = M.FOOD_NUMERIC + M.FUEL_CHANGE
    num_b = num_a + M.FUEL_VOLATILITY
    cat = M.FOOD_CATEGORICAL
    pa = M.predict_regression(df, train, test, num_a, cat)
    pb = M.predict_regression(df, train, test, num_b, cat)
    return _package(
        "E5", "Przydatność zmienności cen paliw",
        "Sprawdzenie, czy 3-miesięczna zmienność cen paliw wnosi informację ponad samą zmianę ceny.",
        "Niepewność cen paliw (zmienność) przekłada się na ceny żywności i poprawi prognozy.",
        "Regresja: żywność + zmiany cen paliw (bez zmienności)", "Regresja: żywność + zmiany cen paliw + zmienność 3M",
        "zespół", pa, pb,
    )


# ----------------------------------------------------------------------------- przydatność paliw (M1→M2, M3→M4)
def fuel_usefulness(results: pd.DataFrame, preds: dict) -> list[dict]:
    out = []
    for a, b, label in [("M1", "M2", "Regresja"), ("M3", "M4", "SARIMA → SARIMAX")]:
        ra = results.set_index("Model").loc[a, "RMSE"]
        rb = results.set_index("Model").loc[b, "RMSE"]
        per = _per_product_compare(preds[a], preds[b])
        out.append({"rodzina": label, "bez_paliw": a, "z_paliwami": b, "RMSE_bez": ra, "RMSE_z": rb,
                    "zmiana_pct": (rb - ra) / ra * 100,
                    "produkty_z_poprawa": int(sum(r["zmiana_pct"] < 0 for r in per)),
                    "produkty": per})
    return out


def run(features: pd.DataFrame, results: pd.DataFrame, preds: dict, masks: dict, verbose: bool = True) -> dict:
    train, test = masks["train"], masks["test"]
    prices, exog = M.sarimax_inputs(features)
    exps = [
        experiment_harmonic(features, train, test),
        experiment_seasonality(prices, exog),
        experiment_per_category(features, train, test),
        experiment_lags(features, train, test),
        experiment_volatility(features, train, test),
    ]
    if verbose:
        for e in exps:
            print(f"[experiments] {e['id']} {e['tytul']}: {e['metryka']} A={e['metryki_a'][e['metryka']]:.4f} "
                  f"B={e['metryki_b'][e['metryka']]:.4f} ({e['zmiana_pct']:+.1f}%) -> {e['werdykt']}")
    return {"eksperymenty": exps, "przydatnosc_paliw": fuel_usefulness(results, preds)}
