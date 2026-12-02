from typing import Any

from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session


def paginate(db: Session, stmt: Select, page: int, size: int) -> tuple[list[Any], int]:
    """Run a paginated query. Returns (items, total). Two queries: one COUNT, one page."""
    total = db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery())) or 0
    items = list(db.scalars(stmt.limit(size).offset((page - 1) * size)).unique())
    return items, total
