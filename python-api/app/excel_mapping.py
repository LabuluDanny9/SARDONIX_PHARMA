"""
Mapping entre les colonnes « canoniques » (internes) et les feuilles du fichier
SARDONYX / modèles utilisateur (Produit, Prix Unitaire, ID Produit, etc.).
"""
from __future__ import annotations

from datetime import date, datetime

import pandas as pd

CANON_PRODUITS = ["ID", "Nom", "Prix", "Stock initial", "Seuil", "Categorie"]
CANON_ACHATS = ["Date", "ID produit", "Quantité", "Prix"]
CANON_VENTES = ["Date", "ID produit", "Quantité", "Prix", "Statut"]
CANON_PERTES = ["Date", "ID produit", "Quantité", "Motif"]
CANON_FACTURIER = ["N° facture", "Client", "Produit", "Quantité", "Total"]
# Colonne optionnelle ajoutée en interne lors des écritures
DATE_OPTIONAL = "Date"


def _alerte_text(q: float, seuil: float) -> str:
    return "⚠️ STOCK FAIBLE" if q <= seuil else ""


def normalize_produits(produits: pd.DataFrame, stock: pd.DataFrame | None) -> pd.DataFrame:
    if produits is None or produits.empty:
        return pd.DataFrame(columns=CANON_PRODUITS)
    out = produits.copy()
    if "ID" not in out.columns:
        return pd.DataFrame(columns=CANON_PRODUITS)
    out["ID"] = pd.to_numeric(out["ID"], errors="coerce")
    out = out.dropna(subset=["ID"])
    if out.empty:
        return pd.DataFrame(columns=CANON_PRODUITS)
    out["ID"] = out["ID"].astype(int)
    if "Produit" in out.columns:
        out.rename(columns={"Produit": "Nom"}, inplace=True)
    if "Nom" not in out.columns:
        out["Nom"] = ""
    if "Prix Unitaire" in out.columns:
        out["Prix"] = pd.to_numeric(out["Prix Unitaire"], errors="coerce")
    elif "Prix" in out.columns:
        out["Prix"] = pd.to_numeric(out["Prix"], errors="coerce")
    else:
        out["Prix"] = 0.0
    out["Prix"] = out["Prix"].fillna(0)

    if stock is not None and not stock.empty and "Stock Initial" in stock.columns:
        st = stock[["ID", "Stock Initial"]].copy()
        st["ID"] = pd.to_numeric(st["ID"], errors="coerce")
        st = st.dropna(subset=["ID"])
        st["ID"] = st["ID"].astype(int)
        st = st.rename(columns={"Stock Initial": "Stock initial"})
        out = out.merge(st, on="ID", how="left", suffixes=("", "_drop"))
        if "Stock initial_drop" in out.columns:
            out.drop(columns=["Stock initial_drop"], inplace=True, errors="ignore")
    if "Stock initial" not in out.columns or out["Stock initial"].isna().all():
        if "Quantité" in produits.columns:
            qcol = pd.to_numeric(produits.reindex(out.index)["Quantité"], errors="coerce").fillna(0)
            out["Stock initial"] = qcol.values
        else:
            out["Stock initial"] = 0.0
    out["Stock initial"] = pd.to_numeric(out["Stock initial"], errors="coerce").fillna(0)
    out["Seuil"] = pd.to_numeric(out.get("Seuil", 0), errors="coerce").fillna(0)
    if "Catégorie" in out.columns:
        out["Categorie"] = out["Catégorie"].fillna("").astype(str)
    elif "Categorie" in out.columns:
        out["Categorie"] = out["Categorie"].fillna("").astype(str)
    else:
        out["Categorie"] = ""
    return out[CANON_PRODUITS].copy()


def denormalize_produits(
    df: pd.DataFrame,
    stock_qty: dict[int, float] | None = None,
) -> pd.DataFrame:
    rows = []
    for _, r in df.iterrows():
        pid = int(r["ID"])
        seuil = float(r["Seuil"])
        pu = float(r["Prix"])
        q = float(stock_qty[pid]) if stock_qty and pid in stock_qty else float(r["Stock initial"])
        cat = str(r.get("Categorie", "") or "")
        rows.append(
            {
                "ID": pid,
                "Produit": str(r["Nom"]),
                "Catégorie": cat,
                "Quantité": q,
                "Prix Unitaire": pu,
                "Valeur Stock": q * pu,
                "Seuil": seuil,
                "Alerte": _alerte_text(q, seuil),
            }
        )
    return pd.DataFrame(rows)


def _id_achat_col(df: pd.DataFrame) -> str | None:
    for c in ("ID Produit", "ID produit", "id produit"):
        if c in df.columns:
            return c
    return None


def normalize_achats(df: pd.DataFrame) -> pd.DataFrame:
    if df is None or df.empty:
        return pd.DataFrame(columns=CANON_ACHATS)
    out = df.copy()
    col_id = _id_achat_col(out)
    if col_id is None:
        return pd.DataFrame(columns=CANON_ACHATS)
    out.rename(columns={col_id: "ID produit"}, inplace=True)
    if "Prix Unitaire" in out.columns:
        out["Prix"] = pd.to_numeric(out["Prix Unitaire"], errors="coerce")
    elif "Prix" in out.columns:
        out["Prix"] = pd.to_numeric(out["Prix"], errors="coerce")
    else:
        out["Prix"] = 0.0
    out["Quantité"] = pd.to_numeric(out.get("Quantité"), errors="coerce")
    out = out.dropna(subset=["ID produit", "Quantité"])
    if out.empty:
        return pd.DataFrame(columns=CANON_ACHATS)
    out["ID produit"] = pd.to_numeric(out["ID produit"], errors="coerce").astype(int)
    if "Date" in out.columns:
        out["Date"] = pd.to_datetime(out["Date"], errors="coerce")
    else:
        out["Date"] = pd.NaT
    out["Prix"] = out["Prix"].fillna(0)
    return out[CANON_ACHATS].copy()


def denormalize_achats(df: pd.DataFrame) -> pd.DataFrame:
    rows = []
    for _, r in df.iterrows():
        q = float(r["Quantité"])
        pu = float(r["Prix"])
        rows.append(
            {
                "Date": r["Date"],
                "ID Produit": int(r["ID produit"]),
                "Quantité": q,
                "Prix Unitaire": pu,
                "Total": q * pu,
            }
        )
    return pd.DataFrame(rows)


def _id_vente_col(df: pd.DataFrame) -> str | None:
    for c in ("ID Produit", "ID produit"):
        if c in df.columns:
            return c
    return None


def _prix_vente_col(df: pd.DataFrame) -> str:
    if "Prix Vente" in df.columns:
        return "Prix Vente"
    return "Prix"


def normalize_ventes(df: pd.DataFrame) -> pd.DataFrame:
    if df is None or df.empty:
        return pd.DataFrame(columns=CANON_VENTES)
    out = df.copy()
    col_id = _id_vente_col(out)
    if col_id is None:
        return pd.DataFrame(columns=CANON_VENTES)
    out.rename(columns={col_id: "ID produit"}, inplace=True)
    pc = _prix_vente_col(out)
    out["Prix"] = pd.to_numeric(out[pc], errors="coerce")
    out["Quantité"] = pd.to_numeric(out.get("Quantité"), errors="coerce")
    out = out.dropna(subset=["ID produit", "Quantité"])
    if out.empty:
        return pd.DataFrame(columns=CANON_VENTES)
    out["ID produit"] = pd.to_numeric(out["ID produit"], errors="coerce").astype(int)
    if "Date" in out.columns:
        out["Date"] = pd.to_datetime(out["Date"], errors="coerce")
    else:
        out["Date"] = pd.NaT
    out["Prix"] = out["Prix"].fillna(0)
    if "Statut" not in out.columns:
        out["Statut"] = "OK"
    else:
        out["Statut"] = out["Statut"].fillna("OK").astype(str)
    return out[CANON_VENTES].copy()


def denormalize_ventes(df: pd.DataFrame, noms: dict[int, str]) -> pd.DataFrame:
    rows = []
    for _, r in df.iterrows():
        pid = int(r["ID produit"])
        q = float(r["Quantité"])
        pv = float(r["Prix"])
        st = str(r.get("Statut", "OK"))
        d = r["Date"]
        if isinstance(d, pd.Timestamp):
            d = d.to_pydatetime()
        if isinstance(d, datetime):
            d = d.date()
        rows.append(
            {
                "Date": d,
                "ID Produit": pid,
                "Produit": noms.get(pid, ""),
                "Quantité": q,
                "Prix Vente": pv,
                "Statut": st,
                "Total": q * pv,
            }
        )
    return pd.DataFrame(rows)


def _facture_num_col(df: pd.DataFrame) -> str | None:
    for c in ("N° Facture", "N° facture"):
        if c in df.columns:
            return c
    for c in df.columns:
        cl = str(c).lower()
        if "facture" in cl:
            return c
    return None


def normalize_facturier(df: pd.DataFrame) -> pd.DataFrame:
    if df is None or df.empty:
        return pd.DataFrame(columns=CANON_FACTURIER)
    out = df.copy()
    cn = _facture_num_col(out)
    if cn:
        out.rename(columns={cn: "N° facture"}, inplace=True)
    else:
        out["N° facture"] = pd.NA
    for col in ("Client", "Produit", "Quantité", "Total"):
        if col not in out.columns:
            out[col] = pd.NA
    out["Quantité"] = pd.to_numeric(out["Quantité"], errors="coerce")
    out["Total"] = pd.to_numeric(out["Total"], errors="coerce")
    out = out.dropna(subset=["N° facture"])
    base = out[CANON_FACTURIER].copy()
    if "Date" in out.columns:
        base[DATE_OPTIONAL] = pd.to_datetime(out["Date"], errors="coerce")
    return base


def denormalize_facturier(df: pd.DataFrame) -> pd.DataFrame:
    rows = []
    for _, r in df.iterrows():
        nf = r["N° facture"]
        if pd.isna(nf):
            continue
        num = int(float(nf))
        q = float(r["Quantité"])
        tot = float(r["Total"])
        pu = tot / q if q else 0.0
        d = r[DATE_OPTIONAL] if DATE_OPTIONAL in df.columns else None
        if d is not None and not pd.isna(d):
            if isinstance(d, pd.Timestamp):
                d = d.date()
            elif isinstance(d, datetime):
                d = d.date()
        else:
            d = date.today()
        rows.append(
            {
                "N° Facture": num,
                "Date": d,
                "Client": str(r["Client"]),
                "Produit": str(r["Produit"]),
                "Quantité": q,
                "Prix Unitaire": pu,
                "Total": tot,
            }
        )
    return pd.DataFrame(rows)


def normalize_pertes(df: pd.DataFrame) -> pd.DataFrame:
    if df is None or df.empty:
        return pd.DataFrame(columns=CANON_PERTES)
    out = df.copy()
    col_id = _id_achat_col(out)
    if col_id is None:
        return pd.DataFrame(columns=CANON_PERTES)
    out.rename(columns={col_id: "ID produit"}, inplace=True)
    out["Quantité"] = pd.to_numeric(out.get("Quantité"), errors="coerce")
    out = out.dropna(subset=["ID produit", "Quantité"])
    if out.empty:
        return pd.DataFrame(columns=CANON_PERTES)
    out["ID produit"] = pd.to_numeric(out["ID produit"], errors="coerce").astype(int)
    if "Date" in out.columns:
        out["Date"] = pd.to_datetime(out["Date"], errors="coerce")
    else:
        out["Date"] = pd.NaT
    if "Motif" not in out.columns:
        out["Motif"] = ""
    else:
        out["Motif"] = out["Motif"].fillna("").astype(str)
    return out[CANON_PERTES].copy()


def denormalize_pertes(df: pd.DataFrame, noms: dict[int, str]) -> pd.DataFrame:
    rows = []
    for _, r in df.iterrows():
        pid = int(r["ID produit"])
        q = float(r["Quantité"])
        d = r["Date"]
        if isinstance(d, pd.Timestamp):
            d = d.to_pydatetime()
        if isinstance(d, datetime):
            d = d.date()
        rows.append(
            {
                "Date": d,
                "ID Produit": pid,
                "Produit": noms.get(pid, ""),
                "Quantité": q,
                "Motif": str(r.get("Motif", "")),
            }
        )
    return pd.DataFrame(rows)


