from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, Field


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=128)


class ProductBase(BaseModel):
    nom: str = Field(min_length=1, max_length=255)
    prix: float = Field(gt=0)
    categorie: str = Field(default="", max_length=120)
    # Lecture Excel : peut être négatif si le fichier est incohérent (ventes > stock).
    stock_initial: float
    seuil: float = Field(ge=0)


class ProductCreate(ProductBase):
    """Création : stock initial doit rester ≥ 0."""

    stock_initial: float = Field(ge=0)


class ProductUpdate(BaseModel):
    nom: Optional[str] = Field(None, min_length=1, max_length=255)
    prix: Optional[float] = Field(None, gt=0)
    categorie: Optional[str] = Field(None, max_length=120)
    stock_initial: Optional[float] = Field(None, ge=0)
    seuil: Optional[float] = Field(None, ge=0)


class ProductOut(ProductBase):
    id: int


class ProductWithStock(ProductOut):
    stock_calcule: float
    alerte_seuil: bool


class PurchaseCreate(BaseModel):
    date: date
    id_produit: int
    quantite: int = Field(ge=1)
    prix_unitaire: float = Field(gt=0)


class PurchaseOut(BaseModel):
    date: date
    id_produit: int
    quantite: int
    prix_unitaire: float


class SaleCreate(BaseModel):
    date: date
    id_produit: int
    quantite: int = Field(ge=1)
    # 0 autorisé (pertes enregistrées comme vente à prix nul côté stock)
    prix_unitaire: float = Field(ge=0)


class SaleOut(BaseModel):
    date: date
    id_produit: int
    quantite: int
    prix_unitaire: float


class InvoiceLineCreate(BaseModel):
    """facture_date : évite le nom « date » qui entre en conflit avec datetime.date côté Pydantic."""

    client: str = Field(min_length=1, max_length=255)
    id_produit: int
    quantite: int = Field(ge=1)
    facture_date: Optional[date] = None
    """Heure facture (HH:MM, 24 h). Si omise : heure courante au moment de la création."""
    facture_time: Optional[str] = Field(None, max_length=8)


class InvoiceLineOut(BaseModel):
    numero_facture: int
    client: str
    produit_nom: str
    quantite: int
    total: float


class LossCreate(BaseModel):
    date: date
    id_produit: int
    quantite: int = Field(ge=1)
    motif: str = Field(default="", max_length=500)


class LossOut(BaseModel):
    date: date
    id_produit: int
    quantite: int
    motif: str
    produit_nom: str = ""


class DashboardStats(BaseModel):
    chiffre_affaires_periode: float
    nombre_ventes_lignes: int
    produits_en_rupture: list[ProductWithStock]
    top_produits: list[dict]


class LiveFeedRow(BaseModel):
    """Une ligne de vente pour le flux temps réel."""

    at: str
    id_produit: int
    produit_nom: str
    quantite: int
    total: float


class LiveHourlyPoint(BaseModel):
    hour: int
    ca: float
    ventes: int


class LiveTopProduct(BaseModel):
    id_produit: int
    nom: str
    ca: float | None = None
    quantite: int | None = None


class LiveTrendHint(BaseModel):
    id_produit: int
    nom: str
    delta_pct: float


class LiveForecastRow(BaseModel):
    id_produit: int
    nom: str
    stock: float
    jours_restants: float | None = None


class LiveNotification(BaseModel):
    type: str
    message: str


class LiveDashboard(BaseModel):
    """Données agrégées pour le dashboard temps réel (polling)."""

    server_time: str
    ca_jour: float
    transactions_jour: int
    panier_moyen_jour: float
    ca_7_jours: float
    stock_critique: int
    stock_faible: int
    stock_ok: int
    top_produit_jour: LiveTopProduct | None
    top_produit_7j: LiveTopProduct | None
    ventes_par_heure: list[LiveHourlyPoint]
    heures_mode: str
    recent_feed: list[LiveFeedRow]
    notifications: list[LiveNotification]
    tendance_hausse: LiveTrendHint | None
    tendance_baisse: LiveTrendHint | None
    previsions_rupture: list[LiveForecastRow]


class PharmacistProfile(BaseModel):
    prenom: str = ""
    nom: str = ""
    titre: str = "Pharmacien"
    telephone: str = ""
    email: str = ""
    notes: str = ""


class PharmacyProfile(BaseModel):
    nom_officine: str = ""
    adresse: str = ""
    ville: str = ""
    code_postal: str = ""
    telephone: str = ""
    email: str = ""
    numero_autorisation: str = ""
    documents_references: str = ""
    horaires: str = ""


class RecommendationEntry(BaseModel):
    id: str
    mots_cles: str
    titre: str
    conseils: str
    avertissement: str


class FirstAidEntry(BaseModel):
    id: str
    titre: str
    situation: str
    etapes: list[str]
    appeler_si: str


class HealthOut(BaseModel):
    status: str
    excel_path: str
    excel_exists: bool
