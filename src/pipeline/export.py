"""Eksport wyników: CSV do reports/eksperymenty/, JSON-y dla frontendu (public/data/processed/)
oraz automatycznie generowany raport docs/eksperymenty.md."""
from __future__ import annotations

import json
import math
from datetime import datetime

import numpy as np
import pandas as pd

from . import config as C
from . import models as M
from .features import fuel_wide


# ----------------------------------------------------------------------------- JSON
def _clean(o, nd=4):
    if isinstance(o, dict):
        return {str(k): _clean(v, nd) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [_clean(v, nd) for v in o]
    if isinstance(o, (np.bool_, bool)):
        return bool(o)
    if isinstance(o, (np.integer,)):
        return int(o)
    if isinstance(o, (float, np.floating)):
        return None if math.isnan(o) or math.isinf(o) else round(float(o), nd)
    if isinstance(o, pd.Timestamp):
        return o.strftime("%Y-%m-%d")
    return o


def write_json(name: str, payload) -> None:
    C.FRONTEND_DIR.mkdir(parents=True, exist_ok=True)
    with open(C.FRONTEND_DIR / name, "w", encoding="utf-8") as f:
        json.dump(_clean(payload), f, ensure_ascii=False, separators=(",", ":"))


# ----------------------------------------------------------------------------- dashboard
def dashboard_payload(food: pd.DataFrame, fuel_monthly: pd.DataFrame, quality: dict) -> dict:
    fuels = fuel_wide(fuel_monthly)
    prices = food.pivot(index="data", columns="Produkt", values="cena").reindex(columns=C.BASKET)
    basket = prices.sum(axis=1)
    idx = prices / prices.iloc[0] * 100
    cat_idx = idx.T.groupby(pd.Series(C.CATEGORIES)).mean().T

    series = []
    for d in prices.index:
        row = {"data": d.strftime("%Y-%m"), "koszyk": basket.loc[d], "koszyki_za_100zl": 100 / basket.loc[d],
               "indeks_koszyka": basket.loc[d] / basket.iloc[0] * 100}
        for f in C.FUELS:
            row[f] = fuels.loc[d, f]
            row[f"{f}_indeks"] = fuels.loc[d, f] / fuels.iloc[0][f] * 100
        for p in C.BASKET:
            row[C.SHORT_NAMES[p]] = prices.loc[d, p]
        for cat in cat_idx.columns:
            row[f"kat:{cat}"] = cat_idx.loc[d, cat]
        series.append(row)

    yearly = []
    for y, g in prices.groupby(prices.index.year):
        f = fuels.loc[fuels.index.year == y]
        yearly.append({"rok": int(y), "koszyk_sredni": g.sum(axis=1).mean(), "ON_sredni": f["ONEkodiesel"].mean(),
                       "Pb95_sredni": f["Pb95"].mean(), "miesiace": int(len(g))})
    for i in range(1, len(yearly)):
        yearly[i]["koszyk_zmiana_pct"] = (yearly[i]["koszyk_sredni"] / yearly[i - 1]["koszyk_sredni"] - 1) * 100
        yearly[i]["ON_zmiana_pct"] = (yearly[i]["ON_sredni"] / yearly[i - 1]["ON_sredni"] - 1) * 100

    products = []
    for p in C.BASKET:
        s = prices[p]
        products.append({"id": C.SHORT_NAMES[p], "nazwa": p, "kategoria": C.CATEGORIES[p],
                         "cena_start": s.iloc[0], "cena_koniec": s.iloc[-1],
                         "zmiana_pct": (s.iloc[-1] / s.iloc[0] - 1) * 100,
                         "min": s.min(), "max": s.max(),
                         "outliery": int(food.loc[food["Produkt"] == p, "outlier_iqr"].sum())})

    # Korelacja miesięcznych zmian ceny koszyka i ON (cała próba, opis EDA – nie do modelu)
    b_chg = basket.pct_change() * 100
    on_chg = fuels["ONEkodiesel"].pct_change() * 100
    corr_by_lag = [{"lag": k, "korelacja": b_chg.corr(on_chg.shift(k))} for k in range(0, 13)]

    return {
        "meta": {
            "wygenerowano": datetime.now().strftime("%Y-%m-%d %H:%M"),
            "okres": [prices.index[0].strftime("%Y-%m"), prices.index[-1].strftime("%Y-%m")],
            "miesiace": int(len(prices)),
            "produkty": len(C.BASKET),
            "kategorie": sorted(set(C.CATEGORIES.values())),
            "paliwa": C.FUELS,
            "paliwa_etykiety": C.FUEL_LABELS,
            "rekordy_paliwa_dzienne": quality["paliwa_surowe"]["rekordy_po_czyszczeniu"],
            "rekordy_paliwa_surowe": quality["paliwa_surowe"]["rekordy_surowe"],
            "rekordy_zywnosc": quality["zywnosc"]["rekordy_po_czyszczeniu"],
            "rekordy_zywnosc_surowe": quality["zywnosc"]["rekordy_surowe"],
        },
        "szereg_miesieczny": series,
        "roczne": yearly,
        "produkty": products,
        "korelacja_koszyk_on": corr_by_lag,
    }


# ----------------------------------------------------------------------------- modele
def models_payload(results: pd.DataFrame, preds: dict) -> dict:
    per_product = []
    for p in C.BASKET:
        row = {"Produkt": C.SHORT_NAMES[p], "kategoria": C.CATEGORIES[p]}
        for name, pr in preds.items():
            g = pr.loc[pr["Produkt"] == p]
            row[name] = M.metrics(g["cena"], g["prognoza"])["RMSE"]
        row["najlepszy"] = min(preds, key=lambda n: row[n])
        per_product.append(row)

    test_series = {}
    for p in C.BASKET:
        base = preds["M0"].loc[preds["M0"]["Produkt"] == p, ["data", "cena"]].set_index("data")
        frame = base.rename(columns={"cena": "rzeczywista"})
        for name, pr in preds.items():
            frame[name] = pr.loc[pr["Produkt"] == p].set_index("data")["prognoza"]
        test_series[C.SHORT_NAMES[p]] = [{"data": d.strftime("%Y-%m"), **r} for d, r in frame.to_dict("index").items()]

    basket = preds["M0"].groupby("data")["cena"].sum().to_frame("rzeczywista")
    for name, pr in preds.items():
        basket[name] = pr.groupby("data")["prognoza"].sum()
    basket_series = [{"data": d.strftime("%Y-%m"), **r} for d, r in basket.to_dict("index").items()]

    wins = pd.Series([r["najlepszy"] for r in per_product]).value_counts().to_dict()
    return {
        "protokol": {
            "trening": f"do {C.TRAIN_END[:7]}",
            "test": f"{C.TEST_START[:7]} – {C.TEST_END[:7]}",
            "opis": "Walk-forward, horyzont 1 miesiąc: parametry estymowane na danych do 12.2024, prognoza każdego "
                    "miesiąca testowego na podstawie informacji z miesiąca t-1. Te same miesiące i produkty dla wszystkich modeli.",
            "metryka_glowna": C.PRIMARY_METRIC,
        },
        "wyniki": results.to_dict("records"),
        "rmse_produkty": per_product,
        "wygrane": {k: int(v) for k, v in wins.items()},
        "szereg_testowy_produkty": test_series,
        "szereg_testowy_koszyk": basket_series,
    }


# ----------------------------------------------------------------------------- koszyk roczny dla GusAnalysisView
def yearly_basket_csv(food: pd.DataFrame, forecast: dict) -> None:
    """Plik w formacie gus_zywnosc_analiza_koszyka_*.csv (15 produktów GUS + prognozy SARIMAX)."""
    prices = food.pivot(index="data", columns="Produkt", values="cena").reindex(columns=C.BASKET)
    years = list(range(2019, 2026))
    yearly = prices.groupby(prices.index.year).mean().loc[years]
    fc = forecast["scenariusze"]["stala"]["produkty"]
    hist_2026 = prices.loc[prices.index.year == 2026]

    rows = []
    for p in C.BASKET:
        short = C.SHORT_NAMES[p]
        y = yearly[p]
        f26 = [r["prognoza"] for r in fc[short] if r["data"].startswith("2026")]
        p2026 = float(np.mean(list(hist_2026[p].values) + f26))
        p2027 = float(np.mean([r["prognoza"] for r in fc[short] if r["data"].startswith("2027")]))
        row = {"Produkt": p}
        row.update({str(yr): y.loc[yr] for yr in years})
        row["zmiana_2019_2025"] = (y.loc[2025] / y.loc[2019] - 1) * 100
        row.update({f"{yr}_indeks": y.loc[yr] / y.loc[2019] * 100 for yr in years})
        row.update({f"{yr}_zmiana_proc": (y.loc[yr] / y.loc[yr - 1] - 1) * 100 for yr in years[1:]})
        row["prognoza_2026"] = p2026
        row["prognoza_2027"] = p2027
        rows.append(row)
    out = pd.DataFrame(rows)
    path = C.FRONTEND_CSV_DIR / "gus_zywnosc" / "gus_zywnosc_koszyk_15_2019_2025.csv"
    path.parent.mkdir(parents=True, exist_ok=True)
    out.round(4).to_csv(path, sep=";", decimal=",", index=False, encoding="utf-8")


# ----------------------------------------------------------------------------- CSV + Markdown
def write_reports(results: pd.DataFrame, preds: dict, exp: dict, forecast: dict) -> None:
    C.REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    kw = dict(sep=";", decimal=",", index=False, encoding="utf-8-sig")
    results.round(4).to_csv(C.REPORTS_DIR / "porownanie_modeli_M0_M4.csv", **kw)
    pd.concat([p.assign(Model=n) for n, p in preds.items()]).assign(
        data=lambda x: x["data"].dt.strftime("%Y-%m")).round(4).to_csv(C.REPORTS_DIR / "predykcje_test.csv", **kw)
    summary = [{
        "Eksperyment": e["id"], "Tytuł": e["tytul"], "Metryka": e["metryka"],
        "Wariant A": e["metryki_a"][e["metryka"]], "Wariant B": e["metryki_b"][e["metryka"]],
        "Zmiana %": e["zmiana_pct"], "Werdykt": e["werdykt"],
    } for e in exp["eksperymenty"]]
    pd.DataFrame(summary).round(4).to_csv(C.REPORTS_DIR / "eksperymenty_podsumowanie.csv", **kw)
    for e in exp["eksperymenty"]:
        pd.DataFrame(e["produkty"]).round(4).to_csv(C.REPORTS_DIR / f"{e['id']}_produkty.csv", **kw)
    pd.DataFrame(forecast["scenariusze"]["stala"]["koszyk"]).round(4).to_csv(
        C.REPORTS_DIR / "prognoza_koszyka_2026_2027.csv", **kw)
    write_markdown(results, exp, forecast)


def _fmt(v, nd=4):
    return f"{v:.{nd}f}".replace(".", ",")


def write_markdown(results: pd.DataFrame, exp: dict, forecast: dict) -> None:
    L = [
        "# Eksperymenty i porównanie modeli",
        "",
        f"> Plik generowany automatycznie przez `python -m src.pipeline.run_all` ({datetime.now():%Y-%m-%d %H:%M}). Nie edytować ręcznie.",
        "",
        "## Schemat walidacji (ustalony przed uruchomieniem modeli)",
        "",
        f"- Zbiór treningowy: miesiące do **{C.TRAIN_END[:7]}**; zbiór testowy: **{C.TEST_START[:7]} – {C.TEST_END[:7]}** (22 miesiące × 15 produktów = 330 prognoz).",
        "- Walidacja **walk-forward** z horyzontem 1 miesiąca – każda prognoza korzysta wyłącznie z informacji dostępnych w miesiącu t-1. Brak losowego podziału.",
        f"- Metryka główna: **{C.PRIMARY_METRIC}** [zł]; dodatkowo MAE, MAPE. Kryterium sukcesu eksperymentu: spadek metryki o **min. {C.SUCCESS_THRESHOLD_PCT:.0f}%** (wariant B vs A).",
        "- Regresje przewidują logarytmiczną zmianę ceny m/m (prognoza ceny = cena(t-1)·exp(ŷ)); SARIMA/SARIMAX modelują poziom ceny osobno dla każdego produktu.",
        "",
        "## Porównanie modeli M0 → M4",
        "",
        "| Model | Metoda | Dane | RMSE | śr. RMSE produktu | MAE | MAPE [%] |",
        "|---|---|---|---|---|---|---|",
    ]
    for _, r in results.iterrows():
        L.append(f"| {r['Model']} | {r['metoda']} | {r['dane']} | {_fmt(r['RMSE'])} | {_fmt(r['RMSE_sr_produkt'])} | {_fmt(r['MAE'])} | {_fmt(r['MAPE'], 2)} |")
    best = results.sort_values("RMSE").iloc[0]
    L += ["", f"Najniższe RMSE: **{best['Model']} ({best['nazwa']})**.", "", "### Przydatność cech paliwowych", "",
          "| Rodzina | Bez paliw | Z paliwami | RMSE bez | RMSE z | Zmiana | Produkty z poprawą |", "|---|---|---|---|---|---|---|"]
    for u in exp["przydatnosc_paliw"]:
        L.append(f"| {u['rodzina']} | {u['bez_paliw']} | {u['z_paliwami']} | {_fmt(u['RMSE_bez'])} | {_fmt(u['RMSE_z'])} | {u['zmiana_pct']:+.1f}% | {u['produkty_z_poprawa']}/15 |")
    L += ["", "## Eksperymenty", "", "| Nr | Eksperyment | Metryka | Wariant A | Wariant B | Zmiana | Werdykt |", "|---|---|---|---|---|---|---|"]
    for e in exp["eksperymenty"]:
        L.append(f"| {e['id']} | {e['tytul']} | {e['metryka']} | {_fmt(e['metryki_a'][e['metryka']])} | {_fmt(e['metryki_b'][e['metryka']])} | {e['zmiana_pct']:+.1f}% | {e['werdykt']} |")
    for e in exp["eksperymenty"]:
        L += ["", f"### {e['id']} – {e['tytul']} ({e['odpowiedzialny']})", "",
              f"- **Cel:** {e['cel']}", f"- **Wariant A:** {e['wariant_a']}", f"- **Wariant B:** {e['wariant_b']}",
              f"- **Hipoteza:** {e['hipoteza']}", f"- **Kryterium:** {e['kryterium']}",
              f"- **Wynik:** {e['metryka']} A = {_fmt(e['metryki_a'][e['metryka']])}, B = {_fmt(e['metryki_b'][e['metryka']])} ({e['zmiana_pct']:+.1f}%) → **{e['werdykt']}**.",
              f"- Produkty z poprawą w wariancie B: {sum(p['zmiana_pct'] < 0 for p in e['produkty'])}/15."]
        if e["id"] == "E4":
            L += ["", "| Produkt | Paliwo (EDA) | Lag (EDA) | Paliwo (train) | Lag (train) | r (train) |", "|---|---|---|---|---|---|"]
            for r in e["porownanie_z_eda"]:
                L.append(f"| {r['nazwa_krotka']} | {r['paliwo_eda']} | {r['lag_eda']} | {r['paliwo_train']} | {r['lag_train']} | {_fmt(r['korelacja_train'], 3)} |")
    sc = forecast["scenariusze"]
    L += ["", "## Prognoza kosztu koszyka 11.2026 – 12.2027 (SARIMAX, M4)", "",
          f"Założenie: cena ON w 10.2026 = {_fmt(forecast['ostatnia_cena_on'], 3)} zł/l, od 11.2026 stały trend miesięczny ceny ON zgodny ze scenariuszem.", "",
          "| Scenariusz | Koszyk 11.2026 | Koszyk 12.2027 | 95% PI (12.2027) |", "|---|---|---|---|"]
    for s in sc.values():
        a, b = s["koszyk"][0], s["koszyk"][-1]
        L.append(f"| {s['label']} | {_fmt(a['prognoza'], 2)} zł | {_fmt(b['prognoza'], 2)} zł | {_fmt(b['dolna'], 2)} – {_fmt(b['gorna'], 2)} zł |")
    L += ["", "## Ograniczenia", "",
          "- Okres testowy (2025–2026) jest spokojniejszy niż okres treningowy z szokiem cenowym 2022 r. – cechy dopasowane do 2022 r. mogą się przeuczać.",
          "- Korelacje opóźnień nie są dowodem zależności przyczynowej.",
          "- Prognozy są warunkowe względem przyjętego scenariusza ceny ON; przedział dla koszyka (suma przedziałów produktów) jest szacunkiem ostrożnym.",
          ""]
    (C.DOCS_DIR / "eksperymenty.md").write_text("\n".join(L), encoding="utf-8")


def run(prep: dict, results: pd.DataFrame, preds: dict, exp: dict, forecast: dict, verbose: bool = True) -> None:
    write_json("dashboard.json", dashboard_payload(prep["food"], prep["fuel_monthly"], prep["quality"]))
    write_json("models.json", models_payload(results, preds))
    write_json("experiments.json", {"kryterium_pct": C.SUCCESS_THRESHOLD_PCT, **exp})
    write_json("forecast.json", forecast)
    write_json("quality.json", prep["quality"])
    yearly_basket_csv(prep["food"], forecast)
    write_reports(results, preds, exp, forecast)
    if verbose:
        print(f"[export] JSON -> {C.FRONTEND_DIR.relative_to(C.ROOT)}, CSV -> {C.REPORTS_DIR.relative_to(C.ROOT)}, docs/eksperymenty.md")
