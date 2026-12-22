"""Smart Finance: transactions and budgets."""
import uuid
from datetime import date, timedelta
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, owned_or_404
from app.database.base import get_db
from app.models import Budget, Transaction, User
from app.schemas import (
    BudgetCreate,
    BudgetOut,
    BudgetUpdate,
    TransactionCreate,
    TransactionOut,
    TransactionUpdate,
)

router = APIRouter(prefix="/api", tags=["finance"])


@router.get("/transactions", response_model=list[TransactionOut])
def list_transactions(
    month: str | None = Query(default=None, description="YYYY-MM"),
    type_filter: str | None = Query(default=None, alias="type"),
    category: str | None = None,
    limit: int = Query(default=200, le=500),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(Transaction).where(Transaction.user_id == user.id)
    if month:
        try:
            year, mon = (int(part) for part in month.split("-"))
            start = date(year, mon, 1)
        except ValueError:
            raise HTTPException(status_code=422, detail="month must be YYYY-MM")
        next_month = date(start.year + (start.month == 12), (start.month % 12) + 1, 1)
        stmt = stmt.where(Transaction.transaction_date >= start, Transaction.transaction_date < next_month)
    if type_filter in ("income", "expense"):
        stmt = stmt.where(Transaction.type == type_filter)
    if category:
        stmt = stmt.where(Transaction.category == category)
    stmt = stmt.order_by(Transaction.transaction_date.desc(), Transaction.created_at.desc()).limit(limit)
    return list(db.scalars(stmt))


@router.post("/transactions", response_model=TransactionOut, status_code=status.HTTP_201_CREATED)
def create_transaction(
    payload: TransactionCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    data = payload.model_dump()
    data["amount"] = Decimal(str(round(data["amount"], 2)))
    tx = Transaction(**data, user_id=user.id)
    db.add(tx)
    db.commit()
    db.refresh(tx)
    return tx


@router.patch("/transactions/{tx_id}", response_model=TransactionOut)
def update_transaction(
    tx_id: uuid.UUID,
    payload: TransactionUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tx = owned_or_404(db, Transaction, tx_id, user.id, "Transaction")
    data = payload.model_dump(exclude_unset=True)
    if "amount" in data and data["amount"] is not None:
        data["amount"] = Decimal(str(round(data["amount"], 2)))
    for field, value in data.items():
        setattr(tx, field, value)
    db.commit()
    db.refresh(tx)
    return tx


@router.delete("/transactions/{tx_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_transaction(tx_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    tx = owned_or_404(db, Transaction, tx_id, user.id, "Transaction")
    db.delete(tx)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/budgets", response_model=list[BudgetOut])
def list_budgets(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return list(db.scalars(select(Budget).where(Budget.user_id == user.id).order_by(Budget.category)))


@router.post("/budgets", response_model=BudgetOut, status_code=status.HTTP_201_CREATED)
def create_budget(payload: BudgetCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    existing = db.scalar(
        select(Budget).where(
            Budget.user_id == user.id, Budget.category == payload.category, Budget.period == payload.period
        )
    )
    if existing:
        raise HTTPException(status_code=409, detail="A budget for this category already exists")
    budget = Budget(
        user_id=user.id,
        category=payload.category,
        limit_amount=Decimal(str(round(payload.limit_amount, 2))),
        currency=payload.currency.upper(),
        period=payload.period,
    )
    db.add(budget)
    db.commit()
    db.refresh(budget)
    return budget


@router.patch("/budgets/{budget_id}", response_model=BudgetOut)
def update_budget(
    budget_id: uuid.UUID, payload: BudgetUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    budget = owned_or_404(db, Budget, budget_id, user.id, "Budget")
    data = payload.model_dump(exclude_unset=True)
    if "limit_amount" in data and data["limit_amount"] is not None:
        data["limit_amount"] = Decimal(str(round(data["limit_amount"], 2)))
    for field, value in data.items():
        setattr(budget, field, value)
    db.commit()
    db.refresh(budget)
    return budget


@router.delete("/budgets/{budget_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_budget(budget_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    budget = owned_or_404(db, Budget, budget_id, user.id, "Budget")
    db.delete(budget)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
