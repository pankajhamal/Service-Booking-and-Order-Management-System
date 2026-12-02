from typing import Annotated

from fastapi import APIRouter, Query, status

from app.core.dependencies import AdminUser, DbSession, OptionalUser
from app.models.user import UserRole
from app.schemas.common import Page
from app.schemas.service import ServiceCreate, ServiceFilterParams, ServiceRead, ServiceUpdate
from app.services import service_service

router = APIRouter(prefix="/services", tags=["services"])


def _is_admin(user) -> bool:
    return user is not None and user.role == UserRole.ADMIN


@router.get("", response_model=Page[ServiceRead])
def list_services(
    db: DbSession, user: OptionalUser, params: Annotated[ServiceFilterParams, Query()]
) -> Page[ServiceRead]:
    """Browse services with search, price filter, sorting and pagination.
    Inactive services are only returned to admins who pass `include_inactive=true`."""
    return service_service.list_services(db, params, is_admin=_is_admin(user))


@router.get("/{service_id}", response_model=ServiceRead)
def get_service(service_id: int, db: DbSession, user: OptionalUser) -> ServiceRead:
    return service_service.get_service(db, service_id, is_admin=_is_admin(user))


@router.post("", response_model=ServiceRead, status_code=status.HTTP_201_CREATED)
def create_service(data: ServiceCreate, db: DbSession, _: AdminUser) -> ServiceRead:
    return service_service.create_service(db, data)


@router.patch("/{service_id}", response_model=ServiceRead)
def update_service(service_id: int, data: ServiceUpdate, db: DbSession, _: AdminUser) -> ServiceRead:
    """Update details, price or availability (`is_active`)."""
    return service_service.update_service(db, service_id, data)


@router.delete("/{service_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_service(service_id: int, db: DbSession, _: AdminUser) -> None:
    """Soft delete: the service is deactivated so booking history stays intact."""
    service_service.deactivate_service(db, service_id)
