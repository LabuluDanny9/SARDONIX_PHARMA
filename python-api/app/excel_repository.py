from __future__ import annotations

from contextlib import contextmanager
from pathlib import Path
from typing import Any

import pandas as pd
from filelock import FileLock, Timeout
from openpyxl import Workbook

from app.config import settings
from app.excel_mapping import (
    denormalize_achats,
    denormalize_facturier,
    denormalize_pertes,
    denormalize_produits,
    denormalize_ventes,
    normalize_achats,
    normalize_facturier,
    normalize_pertes,
    normalize_produits,
    normalize_ventes,
)

# Fichier vierge créé si absent (colonnes type SARDONYX)
SHEETS_TEMPLATE = {
    "PRODUITS": ["ID", "Produit", "Catégorie", "Quantité", "Prix Unitaire", "Valeur Stock", "Seuil", "Alerte"],
    "ACHATS": ["Date", "ID Produit", "Quantité", "Prix Unitaire", "Total"],
    "VENTES": ["Date", "ID Produit", "Produit", "Quantité", "Prix Vente", "Statut", "Total"],
    "FACTURIER": ["N° Facture", "Date", "Client", "Produit", "Quantité", "Prix Unitaire", "Total"],
    "PERTES": ["Date", "ID Produit", "Produit", "Quantité", "Motif"],
}


class ExcelRepositoryError(Exception):
    pass


def _ensure_parent(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)


def init_workbook_if_missing(path: Path) -> None:
    _ensure_parent(path)
    if path.exists():
        return
    wb = Workbook()
    default = wb.active
    wb.remove(default)
    for name, cols in SHEETS_TEMPLATE.items():
        ws = wb.create_sheet(title=name)
        ws.append(cols)
    wb.save(path)


@contextmanager
def locked_excel(path: Path, timeout: float = 30.0):
    lock_path = path.with_suffix(path.suffix + ".lock")
    _ensure_parent(path)
    lock = FileLock(str(lock_path), timeout=timeout)
    try:
        lock.acquire()
        yield
    except Timeout as e:
        raise ExcelRepositoryError(
            "Fichier Excel verrouillé ou occupé. Réessayez dans un instant."
        ) from e
    finally:
        if lock.is_locked:
            lock.release()


class ExcelRepository:
    def __init__(self, path: Path | None = None) -> None:
        self.path = path or settings.excel_path

    def load_all(self) -> dict[str, pd.DataFrame]:
        init_workbook_if_missing(self.path)
        try:
            with locked_excel(self.path):
                xl = pd.ExcelFile(self.path, engine="openpyxl")
                raw = {n: pd.read_excel(xl, sheet_name=n) for n in xl.sheet_names}
        except PermissionError as e:
            raise ExcelRepositoryError(
                "Lecture impossible : fermez le fichier Excel dans les autres applications puis réessayez."
            ) from e
        stock_df = raw.get("STOCK")
        produits = normalize_produits(raw.get("PRODUITS", pd.DataFrame()), stock_df)
        achats = normalize_achats(raw.get("ACHATS", pd.DataFrame()))
        ventes = normalize_ventes(raw.get("VENTES", pd.DataFrame()))
        fact = normalize_facturier(raw.get("FACTURIER", pd.DataFrame()))
        pertes = normalize_pertes(raw.get("PERTES", pd.DataFrame()))
        return {
            "PRODUITS": produits,
            "ACHATS": achats,
            "VENTES": ventes,
            "FACTURIER": fact,
            "PERTES": pertes,
        }

    def save_all(self, sheets: dict[str, pd.DataFrame]) -> None:
        """Écrit uniquement les feuilles métier ; conserve STOCK, DASHBOARD, PERTES, etc."""
        init_workbook_if_missing(self.path)
        from app.services.stock_service import compute_all_stocks

        stocks = compute_all_stocks(sheets)
        noms = {}
        for _, r in sheets["PRODUITS"].iterrows():
            noms[int(r["ID"])] = str(r["Nom"])

        d_pro = denormalize_produits(sheets["PRODUITS"], stocks)
        d_ach = denormalize_achats(sheets["ACHATS"])
        d_ven = denormalize_ventes(sheets["VENTES"], noms)
        d_fac = denormalize_facturier(sheets["FACTURIER"])
        d_pert = denormalize_pertes(sheets["PERTES"], noms)

        path = self.path
        try:
            with locked_excel(path):
                if path.exists():
                    with pd.ExcelWriter(
                        path,
                        engine="openpyxl",
                        mode="a",
                        if_sheet_exists="replace",
                    ) as writer:
                        d_pro.to_excel(writer, sheet_name="PRODUITS", index=False)
                        d_ach.to_excel(writer, sheet_name="ACHATS", index=False)
                        d_ven.to_excel(writer, sheet_name="VENTES", index=False)
                        d_fac.to_excel(writer, sheet_name="FACTURIER", index=False)
                        d_pert.to_excel(writer, sheet_name="PERTES", index=False)
                else:
                    with pd.ExcelWriter(path, engine="openpyxl", mode="w") as writer:
                        d_pro.to_excel(writer, sheet_name="PRODUITS", index=False)
                        d_ach.to_excel(writer, sheet_name="ACHATS", index=False)
                        d_ven.to_excel(writer, sheet_name="VENTES", index=False)
                        d_fac.to_excel(writer, sheet_name="FACTURIER", index=False)
                        d_pert.to_excel(writer, sheet_name="PERTES", index=False)
        except PermissionError as e:
            raise ExcelRepositoryError(
                "Écriture impossible : le fichier Excel est probablement ouvert dans Excel ou verrouillé. "
                "Fermez le classeur (SARDONYX_…xlsx) puis réessayez."
            ) from e
        except OSError as e:
            raise ExcelRepositoryError(f"Accès fichier Excel refusé ou disque plein : {e}") from e

    def append_row(self, sheet: str, row: dict[str, Any]) -> None:
        sheets = self.load_all()
        df = sheets[sheet]
        sheets[sheet] = pd.concat([df, pd.DataFrame([row])], ignore_index=True)
        self.save_all(sheets)

    def set_sheet(self, sheet: str, df: pd.DataFrame) -> None:
        sheets = self.load_all()
        sheets[sheet] = df
        self.save_all(sheets)


repo = ExcelRepository()
