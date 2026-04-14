from datetime import datetime, timedelta, timezone

from jose import jwt

from app.config import settings


def create_access_token(sub: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.jwt_expire_minutes)
    payload = {"sub": sub, "exp": expire}
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def get_current_user() -> str:
    """Aucune authentification requise (application locale)."""
    return "local"
