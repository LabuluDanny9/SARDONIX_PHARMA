import pandas as pd
from fastapi import APIRouter, HTTPException, status

from app.excel_repository import ExcelRepositoryError, repo
from app.schemas import SaleCreate, SaleOut
from app.services.stock_service import _to_date, compute_stock_for_product, qty_as_int

router = APIRouter(prefix="/sales", tags=["sales"])


@router.get("", response_model=list[SaleOut])
def list_sales() -> list[SaleOut]:
    sheets = repo.load_all()
    df = sheets["VENTES"]
    if df.empty:
        return []
    out: list[SaleOut] = []
    for _, r in df.iterrows():
        out.append(
            SaleOut(
                date=_to_date(r["Date"]),
                id_produit=int(r["ID produit"]),
                quantite=qty_as_int(r["Quantité"]),
                prix_unitaire=float(r["Prix"]),
            )
        )
    return out


@router.post("", response_model=SaleOut, status_code=status.HTTP_201_CREATED)
def create_sale(body: SaleCreate) -> SaleOut:
    sheets = repo.load_all()
    products = sheets["PRODUITS"]
    achats = sheets["ACHATS"]
    ventes = sheets["VENTES"]
    if body.id_produit not in products["ID"].values:
        raise HTTPException(status_code=400, detail="Produit inconnu")
    stock = compute_stock_for_product(body.id_produit, products, achats, ventes)
    if body.quantite > stock:
        raise HTTPException(
            status_code=400,
            detail=f"Stock insuffisant (disponible: {stock:.2f})",
        )
    row = {
        "Date": body.date,
        "ID produit": body.id_produit,
        "Quantité": body.quantite,
        "Prix": body.prix_unitaire,
        "Statut": "OK",
    }
    sheets["VENTES"] = pd.concat([ventes, pd.DataFrame([row])], ignore_index=True)
    try:
        repo.save_all(sheets)
    except ExcelRepositoryError as e:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(e)) from e
    return SaleOut(
        date=body.date,
        id_produit=body.id_produit,
        quantite=body.quantite,
        prix_unitaire=body.prix_unitaire,
    )
