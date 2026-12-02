import logging

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, UnauthorizedError
from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User, UserRole
from app.schemas.user import Token, UserCreate, UserLogin, UserRead

logger = logging.getLogger(__name__)


def _normalize_email(email: str) -> str:
    return email.strip().lower()


def register_user(db: Session, data: UserCreate) -> User:
    """Create a CUSTOMER account. Admins can't be self-registered."""
    email = _normalize_email(data.email)
    if db.scalar(select(User.id).where(func.lower(User.email) == email)):
        raise ConflictError("An account with this email already exists")

    user = User(
        email=email,
        full_name=data.full_name,
        hashed_password=hash_password(data.password),
        role=UserRole.CUSTOMER,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:  # two registrations for the same email at the same time
        db.rollback()
        raise ConflictError("An account with this email already exists")
    db.refresh(user)
    logger.info("Registered user id=%s", user.id)
    return user


def authenticate(db: Session, data: UserLogin) -> Token:
    user = db.scalar(select(User).where(func.lower(User.email) == _normalize_email(data.email)))
    # Same message for unknown email and wrong password, so emails can't be enumerated.
    if not user or not verify_password(data.password, user.hashed_password):
        raise UnauthorizedError("Incorrect email or password")
    if not user.is_active:
        raise UnauthorizedError("This account is inactive")

    token, expires_in = create_access_token(user.id, user.role.value)
    logger.info("User id=%s logged in", user.id)
    return Token(access_token=token, expires_in=expires_in, user=UserRead.model_validate(user))
