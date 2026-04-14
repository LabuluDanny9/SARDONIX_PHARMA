from pathlib import Path

import pandas as pd
from fastapi import APIRouter, HTTPException, status
from fastapi.responses import FileResponse

from app.config import settings
from app.excel_mapping import DATE_OPTIONAL
from app.excel_repository import ExcelRepositoryError, repo
from app.schemas import InvoiceLineCreate, InvoiceLineOut
from app.services.stock_service import compute_stock_for_product, next_invoice_number, qty_as_int
from app.utils.pdf_invoice import build_invoice_pdf

router = APIRouter(prefix="/invoices", tags=["invoices"])


@router.get("", response_model=list[InvoiceLineOut])
def list_invoices() -> list[InvoiceLineOut]:
    sheets = repo.load_all()
    df = sheets["FACTURIER"]
    if df.empty:
        return []
    out: list[InvoiceLineOut] = []
    for _, r in df.iterrows():
        nf = r["N° facture"]
        numero = int(float(nf)) if nf is not None and str(nf) != "nan" else 0
        out.append(
            InvoiceLineOut(
                numero_facture=numero,
                client=str(r["Client"]),
                produit_nom=str(r["Produit"]),
                quantite=qty_as_int(r["Quantité"]),
                total=float(r["Total"]),
            )
        )
    return out


def _facture_datetime(facture_date, facture_time: str | None):
    """Combine date + heure (HH:MM) ; heure par défaut = maintenant."""
    from datetime import date, datetime, time as dt_time

    d = facture_date or date.today()
    if facture_time and facture_time.strip():
        parts = facture_time.strip().replace(".", ":").split(":")
        try:
            h = max(0, min(23, int(parts[0])))
            m = max(0, min(59, int(parts[1]) if len(parts) > 1 else 0))
            tm = dt_time(h, m)
        except (ValueError, IndexError):
            tm = datetime.now().time().replace(second=0, microsecond=0)
    else:
        tm = datetime.now().time().replace(second=0, microsecond=0)
    return datetime.combine(d, tm)


@router.post("", status_code=status.HTTP_201_CREATED)
def create_invoice(body: InvoiceLineCreate) -> dict:
    """Crée une ligne de facture avec numéro auto, vérifie le stock, génère le PDF."""
    sheets = repo.load_all()
    products = sheets["PRODUITS"]
    achats = sheets["ACHATS"]
    ventes = sheets["VENTES"]
    fact = sheets["FACTURIER"]
    if body.id_produit not in products["ID"].values:
        raise HTTPException(status_code=400, detail="Produit inconnu")
    row_p = products[products["ID"] == body.id_produit].iloc[0]
    nom = str(row_p["Nom"])
    pu = float(row_p["Prix"])
    stock = compute_stock_for_product(body.id_produit, products, achats, ventes)
    if body.quantite > stock:
        raise HTTPException(status_code=400, detail=f"Stock insuffisant (disponible: {stock:.2f})")

    num = next_invoice_number(fact)
    total_ligne = round(body.quantite * pu, 2)
    dt_fact = _facture_datetime(body.facture_date, body.facture_time)
    ligne = {
        "N° facture": num,
        "Date": pd.Timestamp(dt_fact),
        "Client": body.client,
        "Produit": nom,
        "Quantité": body.quantite,
        "Total": total_ligne,
    }
    sheets["FACTURIER"] = pd.concat([fact, pd.DataFrame([ligne])], ignore_index=True)

    vente_row = {
        "Date": dt_fact.date(),
        "ID produit": body.id_produit,
        "Quantité": body.quantite,
        "Prix": pu,
        "Statut": "OK",
    }
    sheets["VENTES"] = pd.concat([ventes, pd.DataFrame([vente_row])], ignore_index=True)

    pdf_name = f"facture_{num}.pdf"
    pdf_path = settings.pdf_export_dir / pdf_name
    try:
        repo.save_all(sheets)
    except ExcelRepositoryError as e:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(e)) from e

    build_invoice_pdf(
        num,
        body.client,
        [(nom, body.quantite, pu, total_ligne)],
        pdf_path,
        facture_datetime=dt_fact,
    )
    return {"numero_facture": num, "total": total_ligne, "pdf_path": str(pdf_path)}


def _numero_series(df: pd.DataFrame) -> pd.Series:
    col = "N° facture"
    if col not in df.columns:
        return pd.Series(dtype=int)
    return pd.to_numeric(df[col], errors="coerce").fillna(0).astype(int)


@router.delete("/facture/{numero}", status_code=status.HTTP_204_NO_CONTENT)
def delete_facture(numero: int) -> None:
    """Supprime toutes les lignes du facturier pour ce numéro de facture et le PDF associé si présent."""
    sheets = repo.load_all()
    fact = sheets["FACTURIER"]
    if fact.empty or "N° facture" not in fact.columns:
        raise HTTPException(status_code=404, detail="Aucune facture")
    nums = _numero_series(fact)
    mask = nums == numero
    if not bool(mask.any()):
        raise HTTPException(status_code=404, detail="Numéro de facture introuvable")
    sheets["FACTURIER"] = fact.loc[~mask].reset_index(drop=True)
    pdf_path = settings.pdf_export_dir / f"facture_{numero}.pdf"
    try:
        if pdf_path.is_file():
            pdf_path.unlink()
    except OSError:
        pass
    try:
        repo.save_all(sheets)
    except ExcelRepositoryError as e:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(e)) from e


@router.post("/reset", status_code=status.HTTP_204_NO_CONTENT)
def reset_all_invoices() -> None:
    """Vide la feuille FACTURIER (toutes les factures). Supprime les PDF générés dans le dossier d’export."""
    sheets = repo.load_all()
    fact = sheets["FACTURIER"]
    if fact.empty:
        sheets["FACTURIER"] = pd.DataFrame(columns=["N° facture", "Client", "Produit", "Quantité", "Total", DATE_OPTIONAL])
    else:
        sheets["FACTURIER"] = fact.iloc[0:0].copy()
    try:
        repo.save_all(sheets)
    except ExcelRepositoryError as e:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(e)) from e
    try:
        settings.pdf_export_dir.mkdir(parents=True, exist_ok=True)
        for f in settings.pdf_export_dir.glob("facture_*.pdf"):
            f.unlink()
    except OSError:
        pass


@router.get("/{numero}/pdf")
def download_pdf(numero: int) -> FileResponse:
    pdf_path = settings.pdf_export_dir / f"facture_{numero}.pdf"
    if not pdf_path.is_file():
        raise HTTPException(status_code=404, detail="PDF introuvable")
    return FileResponse(path=pdf_path, filename=Path(pdf_path).name, media_type="application/pdf")
