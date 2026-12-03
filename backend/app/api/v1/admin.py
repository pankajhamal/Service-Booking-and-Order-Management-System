from typing import Annotated

from fastapi import APIRouter, Query

from app.core.dependencies import AdminUser, DbSession
from app.schemas.admin import AdminStats
from app.schemas.booking import AdminBookingFilterParams, BookingRead, BookingStatusUpdate
from app.schemas.common import Page
from app.schemas.user import UserFilterParams, UserRead
from app.services import admin_service, booking_service, user_service

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/stats", response_model=AdminStats)
def get_stats(db: DbSession, _: AdminUser) -> AdminStats:
    """Counts for the admin dashboard."""
    return admin_service.get_stats(db)


@router.get("/bookings", response_model=Page[BookingRead])
def list_all_bookings(
    db: DbSession, _: AdminUser, params: Annotated[AdminBookingFilterParams, Query()]
) -> Page[BookingRead]:
    """All bookings, filterable by status, date range, user and service."""
    return booking_service.list_all_bookings(db, params)


@router.get("/bookings/{booking_id}", response_model=BookingRead)
def get_booking(booking_id: int, db: DbSession, _: AdminUser) -> BookingRead:
    return booking_service.get_booking(db, booking_id)


@router.patch("/bookings/{booking_id}/status", response_model=BookingRead)
def update_booking_status(
    booking_id: int, data: BookingStatusUpdate, db: DbSession, _: AdminUser
) -> BookingRead:
    """Move a booking to its next status. Invalid transitions return 400."""
    return booking_service.update_booking_status(db, booking_id, data.status)


@router.get("/users", response_model=Page[UserRead])
def list_users(db: DbSession, _: AdminUser, params: Annotated[UserFilterParams, Query()]) -> Page[UserRead]:
    return user_service.list_users(db, params)
