"""Inżynieria cech (LAB4, zadanie 3) – wersja skryptowa notebooka 02_modeling.ipynb.

Jedna obserwacja = produkt × miesiąc. Wszystkie cechy są dostępne najpóźniej
w miesiącu t-1 (brak wycieku informacji z przyszłości).

Zmienna docelowa modeli regresyjnych to logarytmiczna zmiana ceny m/m
(`cel_log_zmiana`); prognoza ceny = cena_lag_1 · exp(prognoza zmiany). Dzięki temu
wspólny model dla 15 produktów nie jest zdominowany przez różnice w poziomie cen
(jaja ~1 zł vs schab ~25 zł), a model naiwny jest szczególnym przypadkiem regresji
(przewidywana zmiana = 0).
"""
from __future__ import annotations

import numpy as np
import pandas as pd

from . import config as C


def fuel_wide(fuel_monthly: pd.DataFrame) -> pd.DataFrame:
    wide = fuel_monthly.pivot(index="data", columns="productName", values="cena_za_litr")
    return wide.reindex(columns=C.FUELS).sort_index()


def fuel_features(fuel_monthly: pd.DataFrame) -> pd.DataFrame:
    """Zmiany % cen paliw opóźnione o 1..12 miesięcy oraz 3-miesięczna zmienność (lag 1)."""
    wide = fuel_wide(fuel_monthly)
    change = wide.pct_change(fill_method=None) * 100
    feats = pd.DataFrame(index=wide.index)
    for fuel in C.FUELS:
        for k in range(1, C.MAX_FUEL_LAG + 1):
            feats[f"{fuel}_zmiana_lag_{k}"] = change[fuel].shift(k)
        feats[f"{fuel}_zmiennosc_3m_lag_1"] = change[fuel].rolling(3).std().shift(1)
    feats.index.name = "data"
    return feats


def build_features(food: pd.DataFrame, fuel_monthly: pd.DataFrame) -> pd.DataFrame:
    df = food[["data", "Produkt", "nazwa_krotka", "kategoria", "cena"]].copy()
    df = df.sort_values(["Produkt", "data"]).reset_index(drop=True)
    g = df.groupby("Produkt")["cena"]

    df["miesiac"] = df["data"].dt.month
    df["miesiac_sin"] = np.sin(2 * np.pi * df["miesiac"] / 12)
    df["miesiac_cos"] = np.cos(2 * np.pi * df["miesiac"] / 12)
    df["cena_lag_1"] = g.shift(1)
    df["cena_lag_12"] = g.shift(12)
    df["zmiana_lag_1"] = (g.shift(1) / g.shift(2) - 1) * 100          # dynamika m/m z poprzedniego miesiąca
    df["zmiana_rr_lag_1"] = (g.shift(1) / g.shift(13) - 1) * 100      # dynamika r/r znana w t-1
    df["sezon_lag_12"] = (g.shift(12) / g.shift(13) - 1) * 100        # zmiana m/m rok temu (sezonowość)
    df["cel_log_zmiana"] = np.log(df["cena"] / df["cena_lag_1"])

    df = df.merge(fuel_features(fuel_monthly).reset_index(), on="data", how="left", validate="many_to_one")
    return df.sort_values(["data", "Produkt"]).reset_index(drop=True)


def encode(features: pd.DataFrame) -> pd.DataFrame:
    """Wersja z kodowaniem one-hot (Produkt, kategoria) – do analiz poza sklearn."""
    return pd.get_dummies(features, columns=["kategoria", "Produkt"], prefix=["kat", "prod"], dtype=int)


def run(food: pd.DataFrame, fuel_monthly: pd.DataFrame, verbose: bool = True) -> pd.DataFrame:
    feats = build_features(food, fuel_monthly)
    csv_kw = dict(sep=";", decimal=",", index=False, encoding="utf-8-sig")
    out = feats.assign(data=feats["data"].dt.strftime("%Y-%m-%d"))
    out.to_csv(C.PROCESSED_DIR / "cechy_model.csv", **csv_kw)
    encode(out).to_csv(C.PROCESSED_DIR / "cechy_model_encoded.csv", **csv_kw)
    if verbose:
        print(f"[features] {feats.shape[0]} wierszy × {feats.shape[1]} kolumn")
    return feats
