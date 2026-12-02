from datetime import datetime
from decimal import Decimal
from enum import Enum

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schemas.common import Money, PageParams, SortOrder


class ServiceBase(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    description: str = Field("", max_length=5000)
    price: Money
    duration_minutes: int = Field(gt=0, le=24 * 60)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Name must be at least 2 characters")
        return value


class ServiceCreate(ServiceBase):
    is_active: bool = True


class ServiceUpdate(BaseModel):
    """All fields optional: only the fields sent are updated."""

    name: str | None = Field(None, min_length=2, max_length=150)
    description: str | None = Field(None, max_length=5000)
    price: Money | None = None
    duration_minutes: int | None = Field(None, gt=0, le=24 * 60)
    is_active: bool | None = None

    @model_validator(mode="after")
    def no_nulls(self) -> "ServiceUpdate":
        for field in self.model_fields_set:
            if getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null")
        return self


class ServiceRead(ServiceBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    is_active: bool
    created_at: datetime
    updated_at: datetime


class ServiceSummary(BaseModel):
    """Compact service info embedded in booking responses."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    price: Money
    duration_minutes: int


class ServiceSortField(str, Enum):
    NAME = "name"
    PRICE = "price"
    CREATED_AT = "created_at"


class ServiceFilterParams(PageParams):
    search: str | None = Field(None, max_length=100, description="Matches name or description")
    min_price: Decimal | None = Field(None, ge=0)
    max_price: Decimal | None = Field(None, ge=0)
    include_inactive: bool = Field(False, description="Admin only: also return inactive services")
    sort_by: ServiceSortField = ServiceSortField.NAME
    sort_order: SortOrder = SortOrder.ASC

    @model_validator(mode="after")
    def price_range(self) -> "ServiceFilterParams":
        if self.min_price is not None and self.max_price is not None and self.min_price > self.max_price:
            raise ValueError("min_price cannot be greater than max_price")
        return self
