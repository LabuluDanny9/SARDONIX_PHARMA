"""
Démarre l’API FastAPI avec Hypercorn (ASGI), alternative à Uvicorn.
Usage (depuis ce dossier) : python run_api.py

Port : API_BIND (défaut 127.0.0.1:8002). Sous Windows, le 8000 est souvent occupé par un autre service (401 sans en-tête X-Sardonix-Api).
Pour utiliser 8000 : $env:API_BIND="127.0.0.1:8000"; python run_api.py
"""
import os
import subprocess
import sys
from pathlib import Path


def main() -> None:
    root = Path(__file__).resolve().parent
    bind = os.environ.get("API_BIND", "127.0.0.1:8002")
    cmd = [
        sys.executable,
        "-m",
        "hypercorn",
        "app.main:app",
        "--bind",
        bind,
        "--reload",
    ]
    raise SystemExit(subprocess.call(cmd, cwd=root))


if __name__ == "__main__":
    main()
