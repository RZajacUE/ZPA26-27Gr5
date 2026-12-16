"""Zadanie 2 (LAB4): odtwarzalny pipeline preprocessingu.

Kroki:
1. Wczytanie surowych danych z data/data_raw/ (pliki NIE są modyfikowane).
2. Czyszczenie paliw: wykluczenie ONArctic2/OnEkoterm, ujednolicenie jednostki,
   przeliczenie PLN/m3 -> PLN/l, odcięcie miesięcy bez danych żywności.
3. Czyszczenie żywności: zamiana identyfikatora okresu GUS na datę, wybór stałego
   koszyka 15 produktów, kontrola cen zerowych.
4. Braki danych: w zbiorze nie ma braków w cenach; przerw w notowaniach paliw
   (weekendy/święta) nie imputujemy – agregujemy do mediany miesięcznej.
5. Outliery (IQR): zgodnie z docs/jakosc_danych.md są OZNACZANE flagą, nie usuwane.
6. Kodowanie: one-hot kategorii i produktów (plik cechy_model_encoded.csv).
   Skalowanie (StandardScaler) odbywa się w pipeline sklearn dopasowanym wyłącznie
   na zbiorze treningowym, żeby uniknąć wycieku informacji z okresu testowego.
7. Zapis do data/processed/ wraz z raportem kontroli jakości (raport_jakosci.json).
"""
from __future__ import annotations

import json

import numpy as np
import pandas as pd

from . import config as C


# ----------------------------------------------------------------------------- wczytanie
def load_raw_fuel() -> pd.DataFrame:
    return pd.read_csv(C.RAW_FUEL_FILE, sep=";", encoding="utf-8-sig")


def load_raw_food() -> pd.DataFrame:
    return pd.read_csv(C.RAW_FOOD_FILE, sep=",", encoding="utf-8-sig")


# ----------------------------------------------------------------------------- pomocnicze
def iqr_flag(values: pd.Series, k: float = 1.5) -> pd.Series:
    q1, q3 = values.quantile([0.25, 0.75])
    iqr = q3 - q1
    return (values < q1 - k * iqr) | (values > q3 + k * iqr)


def months_index() -> pd.DatetimeIndex:
    return pd.date_range(C.START_MONTH, C.END_MONTH, freq="MS")


# ----------------------------------------------------------------------------- paliwa
def clean_fuel(raw: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    report: dict = {"zbior": "Ceny hurtowe paliw ORLEN – dane surowe", "rekordy_surowe": int(len(raw))}
    df = raw.copy()

    report["braki_lokalizacji_pct"] = round(float(df["locationName"].isna().mean() * 100), 2)
    report["braki_unit_pct"] = round(float(df["unit"].isna().mean() * 100), 2)
    report["braki_publishFrom_pct"] = round(float(df["publishFrom"].isna().mean() * 100), 2)

    excluded = df["productName"].isin(C.EXCLUDED_FUELS)
    report["wykluczone_paliwa"] = {"produkty": C.EXCLUDED_FUELS, "rekordy": int(excluded.sum())}
    df = df.loc[~excluded].copy()

    df["effectiveDate"] = pd.to_datetime(df["effectiveDate"])
    df["publishFrom"] = pd.to_datetime(df["publishFrom"], errors="coerce")
    both = df["publishFrom"].notna()
    report["publishFrom_zgodne_z_effectiveDate"] = int(
        (df.loc[both, "publishFrom"].dt.normalize() == df.loc[both, "effectiveDate"].dt.normalize()).sum()
    )

    df = df.drop(columns=["locationName", "locationSymbol"])
    df["unit"] = "PLN/m3"
    df["cena_za_litr"] = df["value"] / 1000.0
    df["rok"] = df["effectiveDate"].dt.year
    df["miesiac"] = df["effectiveDate"].dt.month
    df["data"] = df["effectiveDate"].dt.to_period("M").dt.to_timestamp()

    report["duplikaty"] = int(df.duplicated(["productName", "effectiveDate"]).sum())
    report["ceny_niedodatnie"] = int((df["value"] <= 0).sum())
    report["daty_z_przyszlosci"] = int((df["effectiveDate"] > pd.Timestamp.today()).sum())

    out_of_range = df["data"] > pd.Timestamp(C.END_MONTH)
    report["odciete_notowania_po_okresie_zywnosci"] = int(out_of_range.sum())
    df = df.loc[~out_of_range & (df["data"] >= pd.Timestamp(C.START_MONTH))]

    df["outlier_iqr"] = df.groupby("productName")["cena_za_litr"].transform(iqr_flag)
    report["outliery_iqr_dzienne"] = int(df["outlier_iqr"].sum())
    report["rekordy_po_czyszczeniu"] = int(len(df))

    df = df.sort_values(["productName", "effectiveDate"]).reset_index(drop=True)
    return df, report


def monthly_fuel(daily: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    monthly = (
        daily.groupby(["rok", "miesiac", "productName"], as_index=False)["cena_za_litr"].median()
    )
    monthly["data"] = pd.to_datetime(
        dict(year=monthly["rok"], month=monthly["miesiac"], day=1)
    )
    monthly = monthly.sort_values(["data", "productName"]).reset_index(drop=True)
    monthly["outlier_iqr"] = monthly.groupby("productName")["cena_za_litr"].transform(iqr_flag)

    counts = monthly.groupby("productName").size()
    report = {
        "zbior": "Ceny hurtowe paliw ORLEN – mediany miesięczne",
        "rekordy": int(len(monthly)),
        "obserwacje_na_paliwo": {k: int(v) for k, v in counts.items()},
        "duplikaty_kluczy": int(monthly.duplicated(["rok", "miesiac", "productName"]).sum()),
        "braki": int(monthly["cena_za_litr"].isna().sum()),
        # otwarta pozycja z raportu jakości: zgodność kolumny data z rok/miesiac
        "zgodnosc_data_rok_miesiac": bool(
            ((monthly["data"].dt.year == monthly["rok"]) & (monthly["data"].dt.month == monthly["miesiac"])).all()
        ),
        "outliery_iqr": {k: int(v) for k, v in monthly.groupby("productName")["outlier_iqr"].sum().items()},
    }
    return monthly, report


# ----------------------------------------------------------------------------- żywność
def clean_food(raw: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    df = raw.rename(columns={"nazwa-pozycja": "Produkt", "wartosc": "cena", "id-daty": "rok", "id-okres": "okres"})
    report: dict = {
        "zbior": "Ceny produktów żywnościowych GUS – dane surowe",
        "rekordy_surowe": int(len(df)),
        "produkty_surowe": int(df["Produkt"].nunique()),
        "braki": int(df["cena"].isna().sum()),
    }
    df["miesiac"] = df["okres"] - 246  # GUS: 247 = styczeń ... 258 = grudzień
    df["data"] = pd.to_datetime(dict(year=df["rok"], month=df["miesiac"], day=1))

    zero = df["cena"] <= 0
    report["ceny_zerowe"] = {
        "liczba": int(zero.sum()),
        "produkty": sorted(df.loc[zero, "Produkt"].unique().tolist()),
    }
    report["duplikaty_kluczy"] = int(df.duplicated(["Produkt", "data"]).sum())

    df = df.loc[df["Produkt"].isin(C.BASKET)].copy()
    missing = set(C.BASKET) - set(df["Produkt"].unique())
    if missing:
        raise ValueError(f"Brak produktów koszyka w danych surowych: {missing}")

    df = df.loc[(df["data"] >= pd.Timestamp(C.START_MONTH)) & (df["data"] <= pd.Timestamp(C.END_MONTH))]
    df["kategoria"] = df["Produkt"].map(C.CATEGORIES)
    df["nazwa_krotka"] = df["Produkt"].map(C.SHORT_NAMES)
    df["outlier_iqr"] = df.groupby("Produkt")["cena"].transform(iqr_flag)
    df = df[["data", "rok", "miesiac", "Produkt", "nazwa_krotka", "kategoria", "cena", "outlier_iqr"]]
    df = df.sort_values(["Produkt", "data"]).reset_index(drop=True)

    counts = df.groupby("Produkt").size()
    report.update({
        "produkty_w_koszyku": len(C.BASKET),
        "rekordy_po_czyszczeniu": int(len(df)),
        "kompletne_szeregi": bool((counts == len(months_index())).all()),
        "outliery_iqr": {C.SHORT_NAMES[k]: int(v) for k, v in df.groupby("Produkt")["outlier_iqr"].sum().items() if v},
    })
    return df, report


def food_wide(food: pd.DataFrame) -> pd.DataFrame:
    wide = food.pivot(index="Produkt", columns="data", values="cena")
    wide.columns = [c.strftime("%Y-%m") for c in wide.columns]
    return wide.reindex(C.BASKET)


# ----------------------------------------------------------------------------- kontrola odtwarzalności
def compare_with_legacy(fuel_m: pd.DataFrame, wide: pd.DataFrame) -> dict:
    """Sprawdza, czy pipeline odtwarza pliki z etapu EDA (data/*.csv)."""
    result = {}
    if C.LEGACY_FUEL_MONTHLY.exists():
        legacy = pd.read_csv(C.LEGACY_FUEL_MONTHLY, sep=";", decimal=",")
        merged = legacy.merge(fuel_m, on=["rok", "miesiac", "productName"], suffixes=("_eda", "_pipeline"))
        result["paliwa_mediany_miesieczne.csv"] = {
            "wiersze_eda": int(len(legacy)),
            "dopasowane": int(len(merged)),
            "max_roznica": float((merged["cena_za_litr_eda"] - merged["cena_za_litr_pipeline"]).abs().max()),
        }
    if C.LEGACY_FOOD_WIDE.exists():
        legacy = pd.read_csv(C.LEGACY_FOOD_WIDE, sep=";", decimal=",", encoding="utf-8-sig").set_index("Produkt")
        legacy = legacy.reindex(index=wide.index, columns=wide.columns)
        result["jedzenie_clean.csv"] = {
            "produkty": int(legacy.shape[0]),
            "miesiace": int(legacy.shape[1]),
            "max_roznica": float((legacy - wide).abs().max().max()),
        }
    return result


# ----------------------------------------------------------------------------- główna funkcja
def run(verbose: bool = True) -> dict:
    C.PROCESSED_DIR.mkdir(parents=True, exist_ok=True)

    fuel_daily, rep_fuel = clean_fuel(load_raw_fuel())
    fuel_m, rep_fuel_m = monthly_fuel(fuel_daily)
    food, rep_food = clean_food(load_raw_food())
    wide = food_wide(food)

    # zgodność zakresu czasowego obu zbiorów
    fuel_months = set(fuel_m["data"])
    food_months = set(food["data"])
    alignment = {
        "miesiace_paliw": len(fuel_months),
        "miesiace_zywnosci": len(food_months),
        "wspolne": len(fuel_months & food_months),
        "zgodne": fuel_months == food_months,
    }

    # zapis (CSV: separator ';', przecinek dziesiętny – jak pozostałe pliki projektu)
    csv_kw = dict(sep=";", decimal=",", index=False, encoding="utf-8-sig")
    fuel_daily.assign(
        effectiveDate=fuel_daily["effectiveDate"].dt.strftime("%Y-%m-%d"),
        publishFrom=fuel_daily["publishFrom"].dt.strftime("%Y-%m-%d"),
        data=fuel_daily["data"].dt.strftime("%Y-%m-%d"),
    ).to_csv(C.PROCESSED_DIR / "paliwa_dzienne_clean.csv", **csv_kw)
    fuel_m.assign(data=fuel_m["data"].dt.strftime("%Y-%m-%d"))[
        ["rok", "miesiac", "productName", "cena_za_litr", "data", "outlier_iqr"]
    ].to_csv(C.PROCESSED_DIR / "paliwa_mediany_miesieczne.csv", **csv_kw)
    food.assign(data=food["data"].dt.strftime("%Y-%m-%d")).to_csv(
        C.PROCESSED_DIR / "zywnosc_ceny_miesieczne.csv", **csv_kw
    )
    wide.reset_index().to_csv(C.PROCESSED_DIR / "zywnosc_ceny_miesieczne_szeroki.csv", **csv_kw)

    quality = {
        "paliwa_surowe": rep_fuel,
        "paliwa_miesieczne": rep_fuel_m,
        "zywnosc": rep_food,
        "zgodnosc_czasowa": alignment,
        "odtworzenie_plikow_eda": compare_with_legacy(fuel_m, wide),
        "decyzje": {
            "braki": "Brak braków w cenach – imputacja niepotrzebna. Przerwy w notowaniach paliw nie są uzupełniane; dane agregowane medianą miesięczną.",
            "outliery": "Outliery IQR są oznaczane kolumną outlier_iqr i pozostawiane – potwierdzono ich zgodność ze źródłem (realne szoki cenowe 2022 r.).",
            "kodowanie": "One-hot dla Produkt i kategoria (cechy_model_encoded.csv); w modelach OneHotEncoder w pipeline sklearn.",
            "skalowanie": "StandardScaler dopasowywany wyłącznie na zbiorze treningowym wewnątrz pipeline'u modelu.",
        },
    }
    with open(C.PROCESSED_DIR / "raport_jakosci.json", "w", encoding="utf-8") as f:
        json.dump(quality, f, ensure_ascii=False, indent=2, default=_json_default)

    if verbose:
        print(f"[preprocessing] paliwa dzienne: {len(fuel_daily)} | miesięczne: {len(fuel_m)} | żywność: {len(food)}")
        print(f"[preprocessing] odtworzenie plików EDA: {quality['odtworzenie_plikow_eda']}")

    return {"fuel_daily": fuel_daily, "fuel_monthly": fuel_m, "food": food, "food_wide": wide, "quality": quality}


def _json_default(o):
    if isinstance(o, (np.integer,)):
        return int(o)
    if isinstance(o, (np.floating,)):
        return float(o)
    if isinstance(o, (np.bool_,)):
        return bool(o)
    if isinstance(o, pd.Timestamp):
        return o.strftime("%Y-%m-%d")
    raise TypeError(type(o))


if __name__ == "__main__":
    run()
