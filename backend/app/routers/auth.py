from typing import Optional
from fastapi import APIRouter, Header, HTTPException, status

from app.schemas import AuthResponse, LoginRequest, SignupRequest, UserResponse
from app.services.auth_service import auth_service

router = APIRouter(prefix="/api/auth", tags=["Auth"])


def _extract_bearer_token(authorization: Optional[str]) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid Authorization header.",
        )
    return authorization.split(" ", 1)[1].strip()


@router.post("/signup", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def signup(payload: SignupRequest) -> AuthResponse:
    return auth_service.signup(payload)


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest) -> AuthResponse:
    return auth_service.login(payload)


@router.get("/me", response_model=UserResponse)
def get_me(authorization: Optional[str] = Header(default=None)) -> UserResponse:
    token = _extract_bearer_token(authorization)
    return auth_service.get_current_user(token)


@router.post("/logout")
def logout(authorization: Optional[str] = Header(default=None)) -> dict:
    token = _extract_bearer_token(authorization)
    auth_service.logout(token)
    return {"message": "Logged out successfully."}
