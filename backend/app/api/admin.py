"""Owner-only account cleanup.

This is an operations route, not a product feature: it exists so a test or demo
account can be removed from a live database without opening a SQL console.

It stays switched off until `ADMIN_TOKEN` is set in the environment, and every
call has to send that token in the `X-Admin-Token` header. With no token set the
routes answer 403, so a deployment that never sets one has no way in at all.
"""
import hmac

from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.database.base import get_db
from app.models import User

router = APIRouter(prefix="/api/admin", tags=["admin"])


def require_admin(x_admin_token: str | None = Header(default=None)) -> None:
    expected = settings.admin_token.strip()
    if not expected:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin routes are off: set ADMIN_TOKEN to enable them",
        )
    if not x_admin_token or not hmac.compare_digest(x_admin_token, expected):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Bad admin token")


@router.get("/users", dependencies=[Depends(require_admin)])
def list_users(db: Session = Depends(get_db)):
    users = db.scalars(select(User).order_by(User.created_at)).all()
    return [
        {
            "id": str(user.id),
            "email": user.email,
            "full_name": user.full_name,
            "created_at": user.created_at.isoformat() if user.created_at else None,
        }
        for user in users
    ]


@router.delete("/users", dependencies=[Depends(require_admin)])
def delete_user(email: str, db: Session = Depends(get_db)):
    """Delete one account and everything it owns.

    The counts come back in the response so the caller can see what went with it;
    children are removed by the cascade on the User relationships.
    """
    address = email.lower().strip()
    user = db.scalar(select(User).where(User.email == address))
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No account with that email")

    removed = {
        "tasks": len(user.tasks),
        "transactions": len(user.transactions),
        "habits": len(user.habits),
        "goals": len(user.goals),
        "budgets": len(user.budgets),
        "events": len(user.events),
        "conversations": len(user.conversations),
    }
    user_id = str(user.id)
    db.delete(user)
    db.commit()
    return {"deleted": address, "id": user_id, "removed": removed}
