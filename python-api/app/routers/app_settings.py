"""Profils pharmacien / officine et contenus d’information (recommandations, premiers secours)."""
from __future__ import annotations

import json
from pathlib import Path

from fastapi import APIRouter, HTTPException

from app.config import settings
from app.schemas import FirstAidEntry, PharmacistProfile, PharmacyProfile, RecommendationEntry

router = APIRouter(prefix="/settings", tags=["settings"])

_PACKAGE_DIR = Path(__file__).resolve().parent.parent
_DEFAULT = _PACKAGE_DIR / "default_content"


def _json_path(name: str) -> Path:
    return settings.data_dir / name


def _read_profile(path: Path, model: type, defaults: dict) -> dict:
    if not path.is_file():
        return {**defaults, **model.model_validate(defaults).model_dump()}
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
        merged = {**defaults, **raw}
        return model.model_validate(merged).model_dump()
    except (json.JSONDecodeError, ValueError):
        return {**defaults, **model.model_validate(defaults).model_dump()}


def _write_json(path: Path, data: dict) -> None:
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


_PHARM_DEFAULT = {
    "prenom": "",
    "nom": "",
    "titre": "Pharmacien",
    "telephone": "",
    "email": "",
    "notes": "",
}
_OFFICINE_DEFAULT = {
    "nom_officine": "",
    "adresse": "",
    "ville": "",
    "code_postal": "",
    "telephone": "",
    "email": "",
    "numero_autorisation": "",
    "documents_references": "",
    "horaires": "",
}


@router.get("/pharmacist", response_model=PharmacistProfile)
def get_pharmacist() -> PharmacistProfile:
    p = _json_path("pharmacist_profile.json")
    data = _read_profile(p, PharmacistProfile, _PHARM_DEFAULT)
    return PharmacistProfile.model_validate(data)


@router.put("/pharmacist", response_model=PharmacistProfile)
def put_pharmacist(body: PharmacistProfile) -> PharmacistProfile:
    path = _json_path("pharmacist_profile.json")
    _write_json(path, body.model_dump())
    return body


@router.get("/pharmacy", response_model=PharmacyProfile)
def get_pharmacy() -> PharmacyProfile:
    p = _json_path("pharmacy_profile.json")
    data = _read_profile(p, PharmacyProfile, _OFFICINE_DEFAULT)
    merged = {**_OFFICINE_DEFAULT, **data}
    if not merged.get("nom_officine"):
        merged["nom_officine"] = settings.pharmacy_name
    return PharmacyProfile.model_validate(merged)


@router.put("/pharmacy", response_model=PharmacyProfile)
def put_pharmacy(body: PharmacyProfile) -> PharmacyProfile:
    path = _json_path("pharmacy_profile.json")
    _write_json(path, body.model_dump())
    return body


def get_pharmacy_pdf_context() -> dict:
    """Nom + lignes d’adresse pour l’en-tête des factures PDF (profil à jour ; sinon nom depuis la config)."""
    p = _json_path("pharmacy_profile.json")
    data = _read_profile(p, PharmacyProfile, _OFFICINE_DEFAULT)
    nom = (data.get("nom_officine") or "").strip() or settings.pharmacy_name
    lines: list[str] = []
    addr = (data.get("adresse") or "").strip()
    if addr:
        lines.append(addr)
    cp = (data.get("code_postal") or "").strip()
    ville = (data.get("ville") or "").strip()
    if cp or ville:
        lines.append(" ".join(x for x in [cp, ville] if x).strip())
    tel = (data.get("telephone") or "").strip()
    if tel:
        lines.append(f"Tél. {tel}")
    return {"name": nom, "address_lines": lines}


def _load_list(path_default: Path, path_override: Path, model: type) -> list:
    src = path_override if path_override.is_file() else path_default
    if not src.is_file():
        return []
    try:
        raw = json.loads(src.read_text(encoding="utf-8"))
        if not isinstance(raw, list):
            return []
        return [model.model_validate(x).model_dump() for x in raw]
    except (json.JSONDecodeError, ValueError):
        return []


@router.get("/recommendations", response_model=list[RecommendationEntry])
def list_recommendations(q: str | None = None) -> list[RecommendationEntry]:
    """Fiches d’information ; filtre optionnel par mots-clés (symptômes, mots du client)."""
    items = _load_list(
        _DEFAULT / "recommendations.json",
        _json_path("recommendations.json"),
        RecommendationEntry,
    )
    if not q or not q.strip():
        return [RecommendationEntry.model_validate(x) for x in items]
    words = [w for w in q.strip().lower().split() if w]
    out: list[dict] = []
    for x in items:
        blob = f"{x.get('mots_cles', '')} {x.get('titre', '')} {x.get('conseils', '')}".lower()
        if not words or any(w in blob for w in words):
            out.append(x)
    return [RecommendationEntry.model_validate(x) for x in out]


@router.get("/first-aid", response_model=list[FirstAidEntry])
def list_first_aid() -> list[FirstAidEntry]:
    items = _load_list(
        _DEFAULT / "premiers_secours.json",
        _json_path("premiers_secours.json"),
        FirstAidEntry,
    )
    return [FirstAidEntry.model_validate(x) for x in items]
