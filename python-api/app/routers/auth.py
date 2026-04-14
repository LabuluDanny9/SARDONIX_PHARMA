from fastapi import APIRouter, HTTPException, status

from app.auth_users import verify_user
from app.deps import create_access_token
from app.schemas import LoginRequest, Token

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=Token)
def login(body: LoginRequest) -> Token:
    if not verify_user(body.username, body.password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Identifiants invalides")
    token = create_access_token(body.username)
    return Token(access_token=token)
