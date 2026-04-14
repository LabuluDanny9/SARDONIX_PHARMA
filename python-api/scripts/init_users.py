"""
Crée data/users.json avec un utilisateur administrateur.
Usage: python scripts/init_users.py [mot_de_passe]
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.auth_users import hash_password  # noqa: E402
from app.config import settings  # noqa: E402


def main() -> None:
    pwd = sys.argv[1] if len(sys.argv) > 1 else "admin123"
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    path = settings.users_path
    users = {
        "admin": {"hash": hash_password(pwd), "role": "admin"},
    }
    with open(path, "w", encoding="utf-8") as f:
        json.dump(users, f, indent=2, ensure_ascii=False)
    print(f"Utilisateur créé : admin / (mot de passe fourni)")
    print(f"Fichier : {path}")


if __name__ == "__main__":
    main()
