"""Uruchamia cały pipeline: preprocessing -> cechy -> modele M0–M4 -> eksperymenty -> prognoza -> eksport.

Użycie (z katalogu głównego repozytorium):
    python -m src.pipeline.run_all
"""
import time
import warnings

import numpy as np

from . import experiments, export, features, forecast, models, preprocessing


def main() -> None:
    warnings.filterwarnings("ignore", category=FutureWarning)
    np.seterr(all="ignore")  # fałszywe ostrzeżenia BLAS (Accelerate/macOS) przy mnożeniu macierzy
    t0 = time.time()
    prep = preprocessing.run()
    feats = features.run(prep["food"], prep["fuel_monthly"])
    results, preds, masks = models.run_all_models(feats)
    exp = experiments.run(feats, results, preds, masks)
    fc = forecast.run(feats, prep["fuel_monthly"])
    export.run(prep, results, preds, exp, fc)
    print(f"Gotowe w {time.time() - t0:.1f} s.")


if __name__ == "__main__":
    main()
