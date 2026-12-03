from pydantic import BaseModel

from app.models.booking import BookingStatus


class AdminStats(BaseModel):
    total_bookings: int
    bookings_by_status: dict[BookingStatus, int]
    total_services: int
    active_services: int
    total_customers: int
