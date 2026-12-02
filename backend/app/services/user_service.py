from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.db.pagination import paginate
from app.models.user import User
from app.schemas.common import Page
from app.schemas.user import UserFilterParams, UserRead


def list_users(db: Session, params: UserFilterParams) -> Page[UserRead]:
    stmt = select(User)
    if params.role:
        stmt = stmt.where(User.role == params.role)
    if params.search:
        pattern = f"%{params.search.strip()}%"
        stmt = stmt.where(or_(User.email.ilike(pattern), User.full_name.ilike(pattern)))
    stmt = stmt.order_by(User.created_at.desc(), User.id.desc())

    items, total = paginate(db, stmt, params.page, params.size)
    return Page.create([UserRead.model_validate(u) for u in items], total, params.page, params.size)
