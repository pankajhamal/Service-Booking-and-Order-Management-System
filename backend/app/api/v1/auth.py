from fastapi import APIRouter, status

from app.core.dependencies import CurrentUser, DbSession
from app.schemas.user import Token, UserCreate, UserLogin, UserRead
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def register(data: UserCreate, db: DbSession) -> UserRead:
    """Create a customer account."""
    return auth_service.register_user(db, data)


@router.post("/login", response_model=Token)
def login(data: UserLogin, db: DbSession) -> Token:
    """Log in with email and password. Returns a JWT access token."""
    return auth_service.authenticate(db, data)


@router.get("/me", response_model=UserRead)
def me(current_user: CurrentUser) -> UserRead:
    """Return the logged-in user's profile."""
    return current_user
