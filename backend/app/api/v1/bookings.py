from typing import Annotated

from fastapi import APIRouter, Query, status

from app.core.dependencies import CurrentUser, DbSession
from app.schemas.booking import BookingCreate, BookingFilterParams, BookingRead
from app.schemas.common import Page
from app.services import booking_service

router = APIRouter(prefix="/bookings", tags=["bookings"])


@router.post("", response_model=BookingRead, status_code=status.HTTP_201_CREATED)
def create_booking(data: BookingCreate, db: DbSession, user: CurrentUser) -> BookingRead:
    return booking_service.create_booking(db, user, data)


@router.get("", response_model=Page[BookingRead])
def list_my_bookings(
    db: DbSession, user: CurrentUser, params: Annotated[BookingFilterParams, Query()]
) -> Page[BookingRead]:
    """The logged-in user's own bookings."""
    return booking_service.list_my_bookings(db, user, params)


@router.get("/{booking_id}", response_model=BookingRead)
def get_my_booking(booking_id: int, db: DbSession, user: CurrentUser) -> BookingRead:
    return booking_service.get_my_booking(db, user, booking_id)


@router.post("/{booking_id}/cancel", response_model=BookingRead)
def cancel_my_booking(booking_id: int, db: DbSession, user: CurrentUser) -> BookingRead:
    """Cancel your own booking while it is PENDING or CONFIRMED."""
    return booking_service.cancel_my_booking(db, user, booking_id)
