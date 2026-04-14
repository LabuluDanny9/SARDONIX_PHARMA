"""Insère des lignes d'exemple dans pharmacie.xlsx (optionnel)."""
from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.config import settings  # noqa: E402
from app.excel_repository import SHEETS, init_workbook_if_missing  # noqa: E402


def main() -> None:
    path = settings.excel_path
    init_workbook_if_missing(path)
    produits = pd.DataFrame(
        [
            {"ID": 1, "Nom": "Paracétamol 500mg", "Prix": 2.5, "Stock initial": 100, "Seuil": 10},
            {"ID": 2, "Nom": "Sérum physiologique", "Prix": 3.0, "Stock initial": 50, "Seuil": 5},
        ]
    )
    achats = pd.DataFrame(columns=SHEETS["ACHATS"])
    ventes = pd.DataFrame(columns=SHEETS["VENTES"])
    fact = pd.DataFrame(columns=SHEETS["FACTURIER"])
    with pd.ExcelWriter(path, engine="openpyxl") as writer:
        produits.to_excel(writer, sheet_name="PRODUITS", index=False)
        achats.to_excel(writer, sheet_name="ACHATS", index=False)
        ventes.to_excel(writer, sheet_name="VENTES", index=False)
        fact.to_excel(writer, sheet_name="FACTURIER", index=False)
    print(f"Données exemple écrites dans {path}")


if __name__ == "__main__":
    main()
