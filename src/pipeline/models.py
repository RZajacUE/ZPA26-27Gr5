"""Modele M0–M4 i metryki (LAB4 zadania 4–5, LAB6).

| Model | Metoda           | Dane                                           |
|-------|------------------|------------------------------------------------|
| M0    | naiwny           | ostatnia znana cena (cena_lag_1)               |
| M1    | regresja liniowa | historia cen żywności                          |
| M2    | regresja liniowa | historia cen żywności + zmiany cen paliw       |
| M3    | SARIMA           | historia cen żywności (osobny model/produkt)   |
| M4    | SARIMAX          | historia cen żywności + zmiany cen ON (exog)   |

Wszystkie modele są oceniane identycznie: prognoza 1 miesiąc naprzód dla każdego
miesiąca okresu testowego (walk-forward), parametry estymowane na danych do
końca 2024 r.
"""
from __future__ import annotations

import warnings

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.linear_model import LinearRegression
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from statsmodels.tools.sm_exceptions import ConvergenceWarning
from statsmodels.tsa.statespace.sarimax import SARIMAX

from . import config as C

# --- zestawy cech -------------------------------------------------------------------
FOOD_NUMERIC = ["miesiac", "zmiana_lag_1", "zmiana_rr_lag_1", "sezon_lag_12"]
FOOD_CATEGORICAL = ["Produkt", "kategoria"]
FUEL_CHANGE = [f"{f}_zmiana_lag_1" for f in C.FUELS]
FUEL_VOLATILITY = [f"{f}_zmiennosc_3m_lag_1" for f in C.FUELS]

M1_FEATURES = {"numeric": FOOD_NUMERIC, "categorical": FOOD_CATEGORICAL}
M2_FEATURES = {"numeric": FOOD_NUMERIC + FUEL_CHANGE + FUEL_VOLATILITY, "categorical": FOOD_CATEGORICAL}

SARIMAX_EXOG = [f"{C.EXOG_FUEL}_zmiana_lag_1", f"{C.EXOG_FUEL}_zmiennosc_3m_lag_1"]

MODEL_INFO = {
    "M0": {"nazwa": "Model naiwny", "metoda": "Ostatnia znana cena", "dane": "Cena z miesiąca t-1", "paliwa": False},
    "M1": {"nazwa": "Regresja (żywność)", "metoda": "Regresja liniowa", "dane": "Historia cen żywności", "paliwa": False},
    "M2": {"nazwa": "Regresja + paliwa", "metoda": "Regresja liniowa", "dane": "Historia cen żywności + zmiany cen paliw", "paliwa": True},
    "M3": {"nazwa": "SARIMA", "metoda": "SARIMA(1,1,1)(1,0,0)[12]", "dane": "Historia cen żywności", "paliwa": False},
    "M4": {"nazwa": "SARIMAX + ON", "metoda": "SARIMAX(1,1,1)(1,0,0)[12]", "dane": "Historia cen żywności + zmiany cen ON", "paliwa": True},
}


# --- metryki --------------------------------------------------------------------
def metrics(y_true, y_pred) -> dict:
    y_true = np.asarray(y_true, dtype=float)
    y_pred = np.asarray(y_pred, dtype=float)
    err = y_true - y_pred
    ss_res = float(np.sum(err ** 2))
    ss_tot = float(np.sum((y_true - y_true.mean()) ** 2))
    return {
        "MAE": float(np.mean(np.abs(err))),
        "RMSE": float(np.sqrt(np.mean(err ** 2))),
        "MAPE": float(np.mean(np.abs(err / y_true)) * 100),
        "R2": 1 - ss_res / ss_tot if ss_tot > 0 else float("nan"),
    }


def evaluate(pred: pd.DataFrame, col: str = "prognoza") -> dict:
    """Metryki zbiorcze + średnie RMSE po produktach (pred: data, Produkt, cena, prognoza)."""
    overall = metrics(pred["cena"], pred[col])
    per_product = pred.groupby("Produkt").apply(lambda g: metrics(g["cena"], g[col])["RMSE"], include_groups=False)
    overall["RMSE_sr_produkt"] = float(per_product.mean())
    return overall


def per_product_metrics(pred: pd.DataFrame, col: str = "prognoza") -> pd.DataFrame:
    rows = []
    for prod, g in pred.groupby("Produkt"):
        m = metrics(g["cena"], g[col])
        m.update({"Produkt": prod, "nazwa_krotka": C.SHORT_NAMES[prod], "kategoria": C.CATEGORIES[prod]})
        rows.append(m)
    return pd.DataFrame(rows)


# --- podział danych -------------------------------------------------------------
def split_masks(df: pd.DataFrame, required: list[str]):
    """Wspólna próba: wiersze z kompletem WSZYSTKICH kandydackich cech (fair comparison)."""
    ok = df[required + ["cel_log_zmiana"]].notna().all(axis=1)
    train = ok & (df["data"] <= pd.Timestamp(C.TRAIN_END))
    test = ok & (df["data"] >= pd.Timestamp(C.TEST_START)) & (df["data"] <= pd.Timestamp(C.TEST_END))
    return train, test


def all_candidate_columns(df: pd.DataFrame) -> list[str]:
    return [c for c in df.columns if "_zmiana_lag_" in c or "_zmiennosc_" in c] + [
        "zmiana_lag_1", "zmiana_rr_lag_1", "sezon_lag_12",
    ]


# --- M0 -------------------------------------------------------------------------
def predict_naive(df: pd.DataFrame, test_mask) -> pd.DataFrame:
    out = df.loc[test_mask, ["data", "Produkt", "cena"]].copy()
    out["prognoza"] = df.loc[test_mask, "cena_lag_1"].values
    return out


# --- M1 / M2 (regresja) --------------------------------------------------------------
def make_regression(numeric: list[str], categorical: list[str]) -> Pipeline:
    transformers = [("num", StandardScaler(), numeric)]
    if categorical:
        transformers.append(("cat", OneHotEncoder(handle_unknown="ignore"), categorical))
    return Pipeline([("prep", ColumnTransformer(transformers)), ("model", LinearRegression())])


def predict_regression(df: pd.DataFrame, train_mask, test_mask, numeric, categorical,
                       groups: str | None = None) -> pd.DataFrame:
    """Uczy regresję na log-zmianie ceny; `groups` = osobny model dla każdej wartości kolumny."""
    out = df.loc[test_mask, ["data", "Produkt", "cena"]].copy()
    out["prognoza"] = np.nan
    group_values = [None] if groups is None else df.loc[train_mask, groups].unique()
    for gv in group_values:
        tr = train_mask if gv is None else train_mask & (df[groups] == gv)
        te = test_mask if gv is None else test_mask & (df[groups] == gv)
        if te.sum() == 0:
            continue
        cat = categorical if gv is None else [c for c in categorical if c != groups]
        model = make_regression(numeric, cat)
        model.fit(df.loc[tr, numeric + cat], df.loc[tr, "cel_log_zmiana"])
        pred_change = model.predict(df.loc[te, numeric + cat])
        out.loc[df.index[te], "prognoza"] = df.loc[te, "cena_lag_1"].values * np.exp(pred_change)
    return out


# --- M3 / M4 (SARIMA / SARIMAX) -----------------------------------------------------
def sarimax_inputs(features: pd.DataFrame):
    prices = features.pivot(index="data", columns="Produkt", values="cena").sort_index().asfreq("MS")
    exog = features.groupby("data")[SARIMAX_EXOG].first().sort_index().asfreq("MS").dropna()
    prices = prices.loc[exog.index]  # wspólny zakres (od 2019-05) dla M3 i M4 – jak w notebooku
    return prices, exog


def predict_sarimax(prices: pd.DataFrame, exog: pd.DataFrame | None, order=C.SARIMA_ORDER,
                    seasonal_order=C.SARIMA_SEASONAL_ORDER) -> pd.DataFrame:
    """Dopasowanie na train, następnie prognozy 1-krokowe na teście przy stałych parametrach."""
    train_idx = prices.index <= pd.Timestamp(C.TRAIN_END)
    test_start, test_end = pd.Timestamp(C.TEST_START), pd.Timestamp(C.TEST_END)
    frames = []
    for prod in prices.columns:
        y = prices[prod]
        x = exog if exog is not None else None
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", ConvergenceWarning)
            warnings.simplefilter("ignore", UserWarning)
            res = SARIMAX(y[train_idx], exog=None if x is None else x[train_idx], order=order,
                          seasonal_order=seasonal_order).fit(disp=False, maxiter=500)
            full = res.apply(y, exog=x, refit=False)
        pred = full.get_prediction(start=test_start, end=test_end).predicted_mean
        frames.append(pd.DataFrame({"data": pred.index, "Produkt": prod, "cena": y.loc[pred.index].values,
                                    "prognoza": pred.values}))
    return pd.concat(frames, ignore_index=True)


# --- porównanie M0–M4 ---------------------------------------------------------------
def run_all_models(features: pd.DataFrame, verbose: bool = True):
    train, test = split_masks(features, all_candidate_columns(features))
    prices, exog = sarimax_inputs(features)

    preds = {
        "M0": predict_naive(features, test),
        "M1": predict_regression(features, train, test, **M1_FEATURES),
        "M2": predict_regression(features, train, test, **M2_FEATURES),
        "M3": predict_sarimax(prices, None),
        "M4": predict_sarimax(prices, exog),
    }
    rows = []
    for name, p in preds.items():
        m = evaluate(p)
        m.update({"Model": name, **MODEL_INFO[name]})
        rows.append(m)
        if verbose:
            print(f"[models] {name}: RMSE={m['RMSE']:.4f} MAE={m['MAE']:.4f} MAPE={m['MAPE']:.2f}%")
    return pd.DataFrame(rows), preds, {"train": train, "test": test}
