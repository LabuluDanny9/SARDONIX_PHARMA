import pandas as pd
from fastapi import APIRouter, HTTPException, status

from app.excel_repository import ExcelRepositoryError, repo
from app.schemas import PurchaseCreate, PurchaseOut
from app.services.stock_service import _to_date, qty_as_int

router = APIRouter(prefix="/purchases", tags=["purchases"])


@router.get("", response_model=list[PurchaseOut])
def list_purchases() -> list[PurchaseOut]:
    sheets = repo.load_all()
    df = sheets["ACHATS"]
    if df.empty:
        return []
    out: list[PurchaseOut] = []
    for _, r in df.iterrows():
        out.append(
            PurchaseOut(
                date=_to_date(r["Date"]),
                id_produit=int(r["ID produit"]),
                quantite=qty_as_int(r["Quantité"]),
                prix_unitaire=float(r["Prix"]),
            )
        )
    return out


@router.post("", response_model=PurchaseOut, status_code=status.HTTP_201_CREATED)
def create_purchase(body: PurchaseCreate) -> PurchaseOut:
    sheets = repo.load_all()
    products = sheets["PRODUITS"]
    if body.id_produit not in products["ID"].values:
        raise HTTPException(status_code=400, detail="Produit inconnu")
    row = {
        "Date": body.date,
        "ID produit": body.id_produit,
        "Quantité": body.quantite,
        "Prix": body.prix_unitaire,
    }
    df = sheets["ACHATS"]
    sheets["ACHATS"] = pd.concat([df, pd.DataFrame([row])], ignore_index=True)
    try:
        repo.save_all(sheets)
    except ExcelRepositoryError as e:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(e)) from e
    return PurchaseOut(
        date=body.date,
        id_produit=body.id_produit,
        quantite=body.quantite,
        prix_unitaire=body.prix_unitaire,
    )
