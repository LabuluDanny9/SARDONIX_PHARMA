import pandas as pd
from fastapi import APIRouter, HTTPException, status

from app.excel_repository import ExcelRepositoryError, repo
from app.schemas import LossCreate, LossOut
from app.services.stock_service import _to_date, compute_stock_for_product, qty_as_int

router = APIRouter(prefix="/losses", tags=["losses"])


@router.get("", response_model=list[LossOut])
def list_losses() -> list[LossOut]:
    sheets = repo.load_all()
    products = sheets["PRODUITS"]
    noms = {int(r["ID"]): str(r["Nom"]) for _, r in products.iterrows()} if not products.empty else {}
    df = sheets["PERTES"]
    if df.empty:
        return []
    out: list[LossOut] = []
    for _, r in df.iterrows():
        pid = int(r["ID produit"])
        out.append(
            LossOut(
                date=_to_date(r["Date"]),
                id_produit=pid,
                quantite=qty_as_int(r["Quantité"]),
                motif=str(r.get("Motif", "")),
                produit_nom=noms.get(pid, ""),
            )
        )
    return out


@router.post("", response_model=LossOut, status_code=status.HTTP_201_CREATED)
def create_loss(body: LossCreate) -> LossOut:
    """Enregistre une perte dans PERTES et diminue le stock (ligne VENTES à prix 0, statut PERTE)."""
    sheets = repo.load_all()
    products = sheets["PRODUITS"]
    achats = sheets["ACHATS"]
    ventes = sheets["VENTES"]
    pertes = sheets["PERTES"]
    if body.id_produit not in products["ID"].values:
        raise HTTPException(status_code=400, detail="Produit inconnu")
    stock = compute_stock_for_product(body.id_produit, products, achats, ventes)
    if body.quantite > stock:
        raise HTTPException(
            status_code=400,
            detail=f"Stock insuffisant pour la perte (disponible: {stock:.2f})",
        )
    nom = str(products.loc[products["ID"] == body.id_produit, "Nom"].iloc[0])
    row_vente = {
        "Date": body.date,
        "ID produit": body.id_produit,
        "Quantité": body.quantite,
        "Prix": 0.0,
        "Statut": "PERTE",
    }
    row_perte = {
        "Date": body.date,
        "ID produit": body.id_produit,
        "Quantité": body.quantite,
        "Motif": body.motif or "",
    }
    sheets["VENTES"] = pd.concat([ventes, pd.DataFrame([row_vente])], ignore_index=True)
    sheets["PERTES"] = pd.concat([pertes, pd.DataFrame([row_perte])], ignore_index=True)
    try:
        repo.save_all(sheets)
    except ExcelRepositoryError as e:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(e)) from e
    return LossOut(
        date=body.date,
        id_produit=body.id_produit,
        quantite=body.quantite,
        motif=body.motif or "",
        produit_nom=nom,
    )
