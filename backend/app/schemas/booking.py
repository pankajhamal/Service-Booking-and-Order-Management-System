from datetime import date, datetime, timezone
from enum import Enum

from pydantic import BaseModel, ConfigDict, EmailStr, Field, computed_field, field_validator, model_validator

from app.models.booking import ALLOWED_TRANSITIONS, BookingStatus
from app.schemas.common import Money, PageParams, SortOrder
from app.schemas.service import ServiceSummary


class BookingCreate(BaseModel):
    service_id: int = Field(gt=0)
    scheduled_at: datetime = Field(description="ISO 8601 date-time; treated as UTC if no timezone is given")
    notes: str | None = Field(None, max_length=1000)

    @field_validator("scheduled_at")
    @classmethod
    def must_be_future(cls, value: datetime) -> datetime:
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        if value <= datetime.now(timezone.utc):
            raise ValueError("Booking time must be in the future")
        return value.replace(second=0, microsecond=0)

    @field_validator("notes")
    @classmethod
    def blank_notes_to_none(cls, value: str | None) -> str | None:
        return value.strip() or None if value else None


class BookingStatusUpdate(BaseModel):
    status: BookingStatus


class UserSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    full_name: str


class BookingRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    status: BookingStatus
    scheduled_at: datetime
    notes: str | None
    price_at_booking: Money
    created_at: datetime
    updated_at: datetime
    service: ServiceSummary
    user: UserSummary

    @computed_field  # type: ignore[prop-decorator]
    @property
    def allowed_transitions(self) -> list[BookingStatus]:
        """Statuses this booking may move to next (used by the admin UI)."""
        return sorted(ALLOWED_TRANSITIONS[self.status], key=list(BookingStatus).index)


class BookingSortField(str, Enum):
    SCHEDULED_AT = "scheduled_at"
    CREATED_AT = "created_at"


class BookingFilterParams(PageParams):
    status: BookingStatus | None = None
    date_from: date | None = Field(None, description="Scheduled on or after this date")
    date_to: date | None = Field(None, description="Scheduled on or before this date")
    sort_by: BookingSortField = BookingSortField.SCHEDULED_AT
    sort_order: SortOrder = SortOrder.DESC

    @model_validator(mode="after")
    def date_range(self) -> "BookingFilterParams":
        if self.date_from and self.date_to and self.date_from > self.date_to:
            raise ValueError("date_from cannot be after date_to")
        return self


class AdminBookingFilterParams(BookingFilterParams):
    user_id: int | None = Field(None, gt=0)
    service_id: int | None = Field(None, gt=0)
