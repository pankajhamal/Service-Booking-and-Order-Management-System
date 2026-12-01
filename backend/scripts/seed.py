"""Seed an admin user, a demo customer and a few services. Safe to run repeatedly."""
import logging
from decimal import Decimal

from sqlalchemy import select

from app.core.config import settings
from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models import Service, User, UserRole

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("seed")

DEMO_CUSTOMER = ("customer@example.com", "Demo Customer", "Customer@123")

SERVICES = [
    ("Home Cleaning", "Full home cleaning by a professional team.", Decimal("49.99"), 120),
    ("AC Repair", "Diagnosis and repair of air-conditioning units.", Decimal("35.00"), 60),
    ("Plumbing", "Fix leaks, blockages and fittings.", Decimal("40.00"), 60),
    ("Electrical Wiring", "Installation and repair of electrical wiring.", Decimal("55.00"), 90),
    ("Pest Control", "Safe pest control treatment for homes.", Decimal("70.00"), 120),
]


def get_or_create_user(db, email: str, full_name: str, password: str, role: UserRole) -> None:
    if db.scalar(select(User).where(User.email == email)):
        logger.info("User %s already exists", email)
        return
    db.add(User(email=email, full_name=full_name, hashed_password=hash_password(password), role=role))
    logger.info("Created %s user %s", role.value, email)


def main() -> None:
    with SessionLocal() as db:
        get_or_create_user(db, settings.ADMIN_EMAIL, "Admin", settings.ADMIN_PASSWORD, UserRole.ADMIN)
        get_or_create_user(db, *DEMO_CUSTOMER, UserRole.CUSTOMER)

        existing = set(db.scalars(select(Service.name)))
        for name, description, price, duration in SERVICES:
            if name not in existing:
                db.add(Service(name=name, description=description, price=price, duration_minutes=duration))
                logger.info("Created service %s", name)
        db.commit()


if __name__ == "__main__":
    main()
