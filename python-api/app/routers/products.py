import pandas as pd
from fastapi import APIRouter, HTTPException, status

from app.excel_repository import ExcelRepositoryError, repo
from app.schemas import ProductCreate, ProductOut, ProductUpdate, ProductWithStock
from app.services.stock_service import list_products_with_stock, next_product_id

router = APIRouter(prefix="/products", tags=["products"])


@router.get("", response_model=list[ProductWithStock])
def list_products() -> list[ProductWithStock]:
    return list_products_with_stock()


@router.post("", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def create_product(body: ProductCreate) -> ProductOut:
    sheets = repo.load_all()
    df = sheets["PRODUITS"]
    pid = next_product_id(df)
    row = {
        "ID": pid,
        "Nom": body.nom,
        "Prix": body.prix,
        "Stock initial": body.stock_initial,
        "Seuil": body.seuil,
        "Categorie": body.categorie or "",
    }
    sheets["PRODUITS"] = pd.concat([df, pd.DataFrame([row])], ignore_index=True)
    try:
        repo.save_all(sheets)
    except ExcelRepositoryError as e:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(e)) from e
    return ProductOut(id=pid, **body.model_dump())


@router.put("/{product_id}", response_model=ProductOut)
def update_product(product_id: int, body: ProductUpdate) -> ProductOut:
    sheets = repo.load_all()
    df = sheets["PRODUITS"]
    idx = df.index[df["ID"] == product_id].tolist()
    if not idx:
        raise HTTPException(status_code=404, detail="Produit introuvable")
    i = idx[0]
    cur = df.loc[i]
    nom = body.nom if body.nom is not None else str(cur["Nom"])
    prix = float(body.prix) if body.prix is not None else float(cur["Prix"])
    stock_initial = float(body.stock_initial) if body.stock_initial is not None else float(cur["Stock initial"])
    seuil = float(body.seuil) if body.seuil is not None else float(cur["Seuil"])
    cat = str(body.categorie) if body.categorie is not None else str(cur.get("Categorie", "") or "")
    df.loc[i, ["Nom", "Prix", "Stock initial", "Seuil", "Categorie"]] = [nom, prix, stock_initial, seuil, cat]
    sheets["PRODUITS"] = df
    try:
        repo.save_all(sheets)
    except ExcelRepositoryError as e:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(e)) from e
    return ProductOut(
        id=product_id,
        nom=nom,
        prix=prix,
        categorie=cat,
        stock_initial=stock_initial,
        seuil=seuil,
    )


@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(product_id: int) -> None:
    sheets = repo.load_all()
    df = sheets["PRODUITS"]
    if df.empty or product_id not in df["ID"].values:
        raise HTTPException(status_code=404, detail="Produit introuvable")
    achats = sheets["ACHATS"]
    ventes = sheets["VENTES"]
    aid = "ID produit"
    if not achats.empty and (achats[aid] == product_id).any():
        raise HTTPException(status_code=400, detail="Impossible de supprimer : achats associés")
    if not ventes.empty and (ventes[aid] == product_id).any():
        raise HTTPException(status_code=400, detail="Impossible de supprimer : ventes associées")
    sheets["PRODUITS"] = df[df["ID"] != product_id].reset_index(drop=True)
    try:
        repo.save_all(sheets)
    except ExcelRepositoryError as e:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(e)) from e
