import logging
from datetime import datetime, time, timedelta, timezone

from sqlalchemy import Select, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import BadRequestError, ConflictError, NotFoundError
from app.db.pagination import paginate
from app.models.booking import ALLOWED_TRANSITIONS, Booking, BookingStatus
from app.models.user import User
from app.schemas.booking import AdminBookingFilterParams, BookingCreate, BookingFilterParams, BookingRead
from app.schemas.common import Page, SortOrder
from app.services.service_service import get_service

logger = logging.getLogger(__name__)

CUSTOMER_CANCELLABLE = {BookingStatus.PENDING, BookingStatus.CONFIRMED}


def _with_relations(stmt: Select) -> Select:
    # Load service and user in the same query (no N+1 when listing bookings).
    return stmt.options(
        joinedload(Booking.service, innerjoin=True),
        joinedload(Booking.user, innerjoin=True),
    )


def _apply_filters(stmt: Select, params: BookingFilterParams) -> Select:
    if params.status:
        stmt = stmt.where(Booking.status == params.status)
    if params.date_from:
        stmt = stmt.where(Booking.scheduled_at >= datetime.combine(params.date_from, time.min, timezone.utc))
    if params.date_to:
        end = datetime.combine(params.date_to + timedelta(days=1), time.min, timezone.utc)
        stmt = stmt.where(Booking.scheduled_at < end)
    if isinstance(params, AdminBookingFilterParams):
        if params.user_id:
            stmt = stmt.where(Booking.user_id == params.user_id)
        if params.service_id:
            stmt = stmt.where(Booking.service_id == params.service_id)

    column = getattr(Booking, params.sort_by.value)
    order = column.asc() if params.sort_order == SortOrder.ASC else column.desc()
    return stmt.order_by(order, Booking.id.desc())


def _page(db: Session, stmt: Select, params: BookingFilterParams) -> Page[BookingRead]:
    items, total = paginate(db, _with_relations(_apply_filters(stmt, params)), params.page, params.size)
    return Page.create([BookingRead.model_validate(b) for b in items], total, params.page, params.size)


def _load(db: Session, booking_id: int) -> Booking | None:
    return db.scalar(_with_relations(select(Booking).where(Booking.id == booking_id)))


def _lock(db: Session, booking_id: int) -> Booking | None:
    """Lock the row until commit so concurrent status changes are applied one at a time."""
    return db.scalar(select(Booking).where(Booking.id == booking_id).with_for_update())


def _change_status(db: Session, booking: Booking, new_status: BookingStatus) -> Booking:
    if new_status not in ALLOWED_TRANSITIONS[booking.status]:
        db.rollback()  # release the row lock
        raise BadRequestError(
            f"Cannot change booking status from {booking.status.value} to {new_status.value}",
            details={"allowed": sorted(s.value for s in ALLOWED_TRANSITIONS[booking.status])},
        )
    old_status = booking.status
    booking.status = new_status
    db.commit()
    logger.info("Booking id=%s status %s -> %s", booking.id, old_status.value, new_status.value)
    return _load(db, booking.id)


# ---------- Customer ----------

def create_booking(db: Session, user: User, data: BookingCreate) -> Booking:
    service = get_service(db, data.service_id)  # 404 if missing or inactive

    booking = Booking(
        user_id=user.id,
        service_id=service.id,
        scheduled_at=data.scheduled_at,
        notes=data.notes,
        status=BookingStatus.PENDING,
        price_at_booking=service.price,
    )
    db.add(booking)
    try:
        db.commit()
    except IntegrityError:
        # The partial unique index rejects a second active booking for the same slot,
        # even when two requests arrive at the same moment.
        db.rollback()
        raise ConflictError("This time slot is already booked for this service")
    logger.info("Booking id=%s created by user id=%s", booking.id, user.id)
    return _load(db, booking.id)


def list_my_bookings(db: Session, user: User, params: BookingFilterParams) -> Page[BookingRead]:
    return _page(db, select(Booking).where(Booking.user_id == user.id), params)


def get_my_booking(db: Session, user: User, booking_id: int) -> Booking:
    booking = _load(db, booking_id)
    # Another user's booking is reported as not found, so IDs can't be probed.
    if booking is None or booking.user_id != user.id:
        raise NotFoundError("Booking not found")
    return booking


def cancel_my_booking(db: Session, user: User, booking_id: int) -> Booking:
    booking = _lock(db, booking_id)
    if booking is None or booking.user_id != user.id:
        db.rollback()
        raise NotFoundError("Booking not found")
    if booking.status not in CUSTOMER_CANCELLABLE:
        db.rollback()
        raise BadRequestError(f"Bookings with status {booking.status.value} can no longer be cancelled")
    return _change_status(db, booking, BookingStatus.CANCELLED)


# ---------- Admin ----------

def list_all_bookings(db: Session, params: AdminBookingFilterParams) -> Page[BookingRead]:
    return _page(db, select(Booking), params)


def get_booking(db: Session, booking_id: int) -> Booking:
    booking = _load(db, booking_id)
    if booking is None:
        raise NotFoundError("Booking not found")
    return booking


def update_booking_status(db: Session, booking_id: int, new_status: BookingStatus) -> Booking:
    booking = _lock(db, booking_id)
    if booking is None:
        db.rollback()
        raise NotFoundError("Booking not found")
    return _change_status(db, booking, new_status)
