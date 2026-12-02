import logging

from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, NotFoundError
from app.db.pagination import paginate
from app.models.service import Service
from app.schemas.common import Page, SortOrder
from app.schemas.service import ServiceCreate, ServiceFilterParams, ServiceRead, ServiceUpdate

logger = logging.getLogger(__name__)


def list_services(db: Session, params: ServiceFilterParams, is_admin: bool) -> Page[ServiceRead]:
    stmt = select(Service)

    # Customers and anonymous visitors only ever see active services.
    if not (is_admin and params.include_inactive):
        stmt = stmt.where(Service.is_active.is_(True))
    if params.search:
        pattern = f"%{params.search.strip()}%"
        stmt = stmt.where(or_(Service.name.ilike(pattern), Service.description.ilike(pattern)))
    if params.min_price is not None:
        stmt = stmt.where(Service.price >= params.min_price)
    if params.max_price is not None:
        stmt = stmt.where(Service.price <= params.max_price)

    column = getattr(Service, params.sort_by.value)
    order = column.asc() if params.sort_order == SortOrder.ASC else column.desc()
    stmt = stmt.order_by(order, Service.id)  # id as tie-breaker keeps pages stable

    items, total = paginate(db, stmt, params.page, params.size)
    return Page.create([ServiceRead.model_validate(s) for s in items], total, params.page, params.size)


def get_service(db: Session, service_id: int, is_admin: bool = False) -> Service:
    service = db.get(Service, service_id)
    if service is None or (not service.is_active and not is_admin):
        raise NotFoundError("Service not found")
    return service


def _ensure_unique_name(db: Session, name: str, exclude_id: int | None = None) -> None:
    stmt = select(Service.id).where(Service.name.ilike(name))
    if exclude_id is not None:
        stmt = stmt.where(Service.id != exclude_id)
    if db.scalar(stmt):
        raise ConflictError("A service with this name already exists")


def _commit(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError:  # unique name lost a race with another request
        db.rollback()
        raise ConflictError("A service with this name already exists")


def create_service(db: Session, data: ServiceCreate) -> Service:
    _ensure_unique_name(db, data.name)
    service = Service(**data.model_dump())
    db.add(service)
    _commit(db)
    db.refresh(service)
    logger.info("Service id=%s created", service.id)
    return service


def update_service(db: Session, service_id: int, data: ServiceUpdate) -> Service:
    service = get_service(db, service_id, is_admin=True)
    changes = data.model_dump(exclude_unset=True)
    if "name" in changes:
        _ensure_unique_name(db, changes["name"], exclude_id=service_id)
    for field, value in changes.items():
        setattr(service, field, value)
    _commit(db)
    db.refresh(service)
    logger.info("Service id=%s updated: %s", service.id, sorted(changes))
    return service


def deactivate_service(db: Session, service_id: int) -> None:
    """Soft delete: existing bookings keep pointing at the service."""
    service = get_service(db, service_id, is_admin=True)
    service.is_active = False
    db.commit()
    logger.info("Service id=%s deactivated", service.id)
