from __future__ import annotations

import json
from pathlib import Path

from passlib.context import CryptContext

from app.config import settings

# pbkdf2_sha256 : pas de dépendance native bcrypt (évite les conflits d’environnement).
pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")


def _load_users() -> dict:
    path: Path = settings.users_path
    if not path.exists():
        return {}
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def verify_user(username: str, password: str) -> bool:
    users = _load_users()
    u = users.get(username)
    if not u:
        return False
    return pwd_context.verify(password, u["hash"])


def hash_password(password: str) -> str:
    return pwd_context.hash(password)
