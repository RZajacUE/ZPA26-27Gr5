"""Przenosi ścieżki artefaktów w rozpakowanym archiwum i otwiera MLflow."""
from pathlib import Path
import sqlite3
import sys
import subprocess
import argparse

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--tylko-sciezki", action="store_true")
args = parser.parse_args()
root = Path(__file__).resolve().parent
db = root / "mlflow_zpa.db"
art = root / "mlflow_artifacts_zpa"
if not db.is_file() or not art.is_dir():
    raise SystemExit("Rozpakuj całe archiwum.")
with sqlite3.connect(db) as con:
    runs = con.execute("SELECT run_uuid, experiment_id FROM runs").fetchall()
    if not runs:
        raise SystemExit("Brak runów w bazie.")
    for rid, eid in runs:
        if not (art / rid / "artifacts").is_dir():
            raise SystemExit(f"Brak katalogu artefaktów runu {rid}. Rozpakuj całe archiwum.")
    for eid in set(eid for rid,eid in runs):
        con.execute("UPDATE experiments SET artifact_location=? WHERE experiment_id=?",(art.as_uri(),eid))
    for rid,eid in runs:
        con.execute("UPDATE runs SET artifact_uri=? WHERE run_uuid=?",((art/rid/"artifacts").as_uri(),rid))
print(f"Zaktualizowano ścieżki dla {len(runs)} runów.")
if not args.tylko_sciezki:
    try:
        import mlflow
    except ImportError:
        raise SystemExit("Zainstaluj MLflow w tym samym Pythonie: python -m pip install mlflow==3.18.2")
    print("Otwórz http://localhost:5000",flush=True)
    subprocess.run([sys.executable,"-m","mlflow","ui","--backend-store-uri",
                    f"sqlite:///{db.as_posix()}","--host","127.0.0.1","--port","5000"],cwd=root,check=True)
