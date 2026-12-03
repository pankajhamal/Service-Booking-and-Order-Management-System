from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Booking, BookingStatus, Service, User, UserRole
from app.schemas.admin import AdminStats


def get_stats(db: Session) -> AdminStats:
    """Dashboard counts in three small aggregate queries."""
    counts = dict(db.execute(select(Booking.status, func.count()).group_by(Booking.status)).all())
    by_status = {status: counts.get(status, 0) for status in BookingStatus}

    total_services, active_services = db.execute(
        select(func.count(), func.count().filter(Service.is_active.is_(True)))
    ).one()
    total_customers = db.scalar(select(func.count()).where(User.role == UserRole.CUSTOMER)) or 0

    return AdminStats(
        total_bookings=sum(by_status.values()),
        bookings_by_status=by_status,
        total_services=total_services,
        active_services=active_services,
        total_customers=total_customers,
    )
