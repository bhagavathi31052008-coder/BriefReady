from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.core.database import create_user, get_user_by_username
from app.core.security import create_token, hash_password, verify_password, verify_token

router = APIRouter()


class RegisterRequest(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


@router.post("/auth/register", response_model=TokenResponse)
def register(payload: RegisterRequest):
    if get_user_by_username(payload.username):
        raise HTTPException(status_code=409, detail="Username already taken")
    user_id = create_user(payload.username, hash_password(payload.password))
    return TokenResponse(access_token=create_token(user_id))


@router.post("/auth/login", response_model=TokenResponse)
def login(payload: LoginRequest):
    user = get_user_by_username(payload.username)
    if user is None or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    return TokenResponse(access_token=create_token(user["id"]))


@router.post("/auth/logout")
def logout():
    return {"status": "ok"}