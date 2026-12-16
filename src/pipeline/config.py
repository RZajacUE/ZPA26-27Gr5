"""Wspólna konfiguracja pipeline'u: ścieżki, koszyk produktów, okresy i parametry modeli.

Wszystkie decyzje, które wpływają na wyniki (podział danych, metryka, kryterium
sukcesu eksperymentu), są zdefiniowane tutaj ZANIM uruchomimy jakikolwiek model,
żeby nie zmieniać ich po zobaczeniu wyników.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

# --- Ścieżki -----------------------------------------------------------------
RAW_DIR = ROOT / "data" / "data_raw"            # surowe dane – tylko do odczytu
PROCESSED_DIR = ROOT / "data" / "processed"      # wynik preprocessingu
REPORTS_DIR = ROOT / "reports" / "eksperymenty"  # tabele wyników (CSV)
FRONTEND_DIR = ROOT / "public" / "data" / "processed"  # JSON-y czytane przez aplikację React
FRONTEND_CSV_DIR = ROOT / "public" / "data" / "csv"
DOCS_DIR = ROOT / "docs"

RAW_FUEL_FILE = RAW_DIR / "fuel_prices.csv"
RAW_FOOD_FILE = RAW_DIR / "ceny_zywnosci_gus_2019_2026.csv"

# Pliki referencyjne z etapu EDA – pipeline sprawdza, że je odtwarza 1:1
LEGACY_FUEL_MONTHLY = ROOT / "data" / "paliwa_mediany_miesieczne.csv"
LEGACY_FOOD_WIDE = ROOT / "data" / "jedzenie_clean.csv"

# --- Zakres danych -------------------------------------------------------------
START_MONTH = "2019-01-01"
END_MONTH = "2026-10-01"   # ostatni miesiąc z danymi GUS; listopad 2026 paliw jest odcinany

FUELS = ["ONEkodiesel", "Pb95", "Pb98"]
EXCLUDED_FUELS = ["ONArctic2", "OnEkoterm"]  # paliwa sezonowe/niszowe – decyzja z raportu jakości

FUEL_LABELS = {"ONEkodiesel": "Olej napędowy (ON)", "Pb95": "Benzyna Pb95", "Pb98": "Benzyna Pb98"}

# --- Stały koszyk 15 produktów (decyzja z raportu jakości, zbiór 3/4) ------------
CATEGORIES = {
    "kasza jęczmienna za 0.5 kg": "Produkty zbożowe",
    "chleb pszenno-żytni za 0.5 kg": "Produkty zbożowe",
    "mąka pszenna za 1 kg": "Produkty zbożowe",
    "mięso wieprzowe z kością (schab środkowy) za 1 kg": "Mięso i wędliny",
    "kiełbasa wędzona za 1 kg": "Mięso i wędliny",
    "szynka wieprzowa gotowana za 1 kg": "Mięso i wędliny",
    "mleko krowie spożywcze o zawartości tłuszczu 3-3,5%, sterylizowane za 1 l": "Nabiał",
    "jaja kurze świeże za 1 szt": "Jaja",
    "masło świeże o zawartości tłuszczu ok. 82,5% za 200 g": "Nabiał",
    "cukier biały kryształ za 1 kg": "Pozostałe",
    "sok jabłkowy za 1 l": "Pozostałe",
    "ser twarogowy półtłusty za 1 kg": "Nabiał",
    "ziemniaki za 1 kg": "Warzywa",
    "cebula za 1 kg": "Warzywa",
    "pomarańcze za 1 kg": "Owoce",
}
BASKET = list(CATEGORIES)

SHORT_NAMES = {
    "kasza jęczmienna za 0.5 kg": "Kasza jęczmienna",
    "chleb pszenno-żytni za 0.5 kg": "Chleb",
    "mąka pszenna za 1 kg": "Mąka pszenna",
    "mięso wieprzowe z kością (schab środkowy) za 1 kg": "Schab",
    "kiełbasa wędzona za 1 kg": "Kiełbasa wędzona",
    "szynka wieprzowa gotowana za 1 kg": "Szynka gotowana",
    "mleko krowie spożywcze o zawartości tłuszczu 3-3,5%, sterylizowane za 1 l": "Mleko",
    "jaja kurze świeże za 1 szt": "Jaja",
    "masło świeże o zawartości tłuszczu ok. 82,5% za 200 g": "Masło",
    "cukier biały kryształ za 1 kg": "Cukier",
    "sok jabłkowy za 1 l": "Sok jabłkowy",
    "ser twarogowy półtłusty za 1 kg": "Twaróg",
    "ziemniaki za 1 kg": "Ziemniaki",
    "cebula za 1 kg": "Cebula",
    "pomarańcze za 1 kg": "Pomarańcze",
}

# --- Schemat walidacji (ustalony przed modelowaniem) ---------------------------
# Walidacja walk-forward z horyzontem 1 miesiąca: model uczony na danych do końca
# 2024 r., a następnie dla każdego miesiąca testowego prognozuje cenę na podstawie
# informacji dostępnych do miesiąca t-1. Brak losowego podziału – szereg czasowy.
TRAIN_END = "2024-12-01"
TEST_START = "2025-01-01"
TEST_END = END_MONTH

PRIMARY_METRIC = "RMSE"
SUCCESS_THRESHOLD_PCT = 5.0   # wariant B musi obniżyć RMSE o min. 5% względem A

# --- Parametry modeli ------------------------------------------------------------
SARIMA_ORDER = (1, 1, 1)
SARIMA_SEASONAL_ORDER = (1, 0, 0, 12)
EXOG_FUEL = "ONEkodiesel"
MAX_FUEL_LAG = 12

# Opóźnienia kandydujące wskazane w EDA (tylko do porównania z doborem na train)
EDA_CANDIDATE_LAGS = [
    {"produkt": "cukier biały kryształ za 1 kg", "paliwo": "ONEkodiesel", "lag": 5},
    {"produkt": "ziemniaki za 1 kg", "paliwo": "ONEkodiesel", "lag": 3},
    {"produkt": "cebula za 1 kg", "paliwo": "Pb95", "lag": 12},
    {"produkt": "KOSZYK", "paliwo": "ONEkodiesel", "lag": 6},
]

# Scenariusze ceny ON dla prognozy 2026-11 – 2027-12: stały trend miesięczny od 11.2026
FORECAST_START = "2026-11-01"
FORECAST_END = "2027-12-01"
FUEL_SCENARIOS = {
    "stala": {"label": "ON bez zmian", "trend_pct": 0.0},
    "spadek": {"label": "ON −2% m/m", "trend_pct": -2.0},
    "wzrost": {"label": "ON +2% m/m", "trend_pct": 2.0},
}
