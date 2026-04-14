from __future__ import annotations

from datetime import date, datetime

import pandas as pd

from app.excel_repository import repo
from app.schemas import ProductWithStock


def _to_date(val) -> date:
    if pd.isna(val):
        return date.today()
    if isinstance(val, datetime):
        return val.date()
    if isinstance(val, date):
        return val
    return pd.Timestamp(val).date()


def compute_stock_for_product(
    product_id: int,
    products: pd.DataFrame,
    achats: pd.DataFrame,
    ventes: pd.DataFrame,
) -> float:
    row = products[products["ID"] == product_id]
    if row.empty:
        return 0.0
    initial = float(row.iloc[0]["Stock initial"])
    aid = "ID produit"
    if not achats.empty and aid in achats.columns:
        aq = achats[achats[aid] == product_id]["Quantité"].sum()
    else:
        aq = 0.0
    if not ventes.empty and aid in ventes.columns:
        vq = ventes[ventes[aid] == product_id]["Quantité"].sum()
    else:
        vq = 0.0
    return float(initial + aq - vq)


def list_products_with_stock() -> list[ProductWithStock]:
    sheets = repo.load_all()
    products = sheets["PRODUITS"]
    achats = sheets["ACHATS"]
    ventes = sheets["VENTES"]
    out: list[ProductWithStock] = []
    for _, r in products.iterrows():
        pid = int(r["ID"])
        sc = compute_stock_for_product(pid, products, achats, ventes)
        seuil = float(r["Seuil"])
        cat = str(r.get("Categorie", "") or "")
        out.append(
            ProductWithStock(
                id=pid,
                nom=str(r["Nom"]),
                prix=float(r["Prix"]),
                categorie=cat,
                stock_initial=float(r["Stock initial"]),
                seuil=seuil,
                stock_calcule=sc,
                alerte_seuil=sc <= seuil,
            )
        )
    return out


def next_product_id(products: pd.DataFrame) -> int:
    if products.empty or "ID" not in products.columns:
        return 1
    return int(products["ID"].max()) + 1


def compute_all_stocks(sheets: dict) -> dict[int, float]:
    products = sheets["PRODUITS"]
    achats = sheets["ACHATS"]
    ventes = sheets["VENTES"]
    out: dict[int, float] = {}
    for pid in products["ID"].dropna().unique():
        pid = int(pid)
        out[pid] = compute_stock_for_product(pid, products, achats, ventes)
    return out


def qty_as_int(val) -> int:
    """Quantité en unités entières (Excel hérité ou saisie)."""
    if val is None:
        return 0
    try:
        if pd.isna(val):
            return 0
    except TypeError:
        pass
    return int(round(float(val)))


def ligne_ca_series(df: pd.DataFrame) -> pd.Series:
    """Montant par ligne (Quantité entière × Prix), arrondi à 2 décimales comme en caisse."""
    if df.empty or "Quantité" not in df.columns or "Prix" not in df.columns:
        return pd.Series(0.0, index=df.index, dtype=float)
    q = pd.to_numeric(df["Quantité"], errors="coerce").fillna(0).round().astype("int64")
    p = pd.to_numeric(df["Prix"], errors="coerce").fillna(0)
    return (q.astype(float) * p).round(2)


def next_invoice_number(fact: pd.DataFrame) -> int:
    col = "N° facture"
    if fact.empty or col not in fact.columns:
        return 1
    s = pd.to_numeric(fact[col], errors="coerce").dropna()
    if s.empty:
        return 1
    return int(s.max()) + 1


def ca_sur_ventes(ventes: pd.DataFrame, debut: date | None, fin: date | None) -> float:
    if ventes.empty:
        return 0.0
    df = ventes.copy()
    df["_d"] = df["Date"].map(_to_date)
    if debut:
        df = df[df["_d"] >= debut]
    if fin:
        df = df[df["_d"] <= fin]
    if df.empty:
        return 0.0
    return float(ligne_ca_series(df).sum())
