"""Pydantic schemas: what the API accepts and what it returns.

Keeping these separate from the models is what stops a client from writing
fields it should not touch (a user id, a password hash, a created_at).
"""
import uuid
from datetime import date, datetime, timedelta
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

Priority = Literal["low", "medium", "high"]
TaskStatus = Literal["todo", "in_progress", "done"]
TxType = Literal["income", "expense"]
GoalStatus = Literal["active", "completed", "paused", "archived"]
Period = Literal["monthly", "weekly"]
Frequency = Literal["daily", "weekly"]


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---------------------------------------------------------------- auth / users
class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    language: Literal["en", "ar"] = "en"
    timezone: str = "Africa/Cairo"
    currency: str = Field(default="EGP", min_length=3, max_length=3)

    @field_validator("password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        if not any(c.isdigit() for c in v) or not any(c.isalpha() for c in v):
            raise ValueError("Password must contain at least one letter and one number")
        return v


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class UserOut(ORMModel):
    id: uuid.UUID
    full_name: str
    email: str
    language: str
    timezone: str
    currency: str
    created_at: datetime


class UserUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    language: Literal["en", "ar"] | None = None
    timezone: str | None = None
    currency: str | None = Field(default=None, min_length=3, max_length=3)


class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)

    @field_validator("new_password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        if not any(c.isdigit() for c in v) or not any(c.isalpha() for c in v):
            raise ValueError("Password must contain at least one letter and one number")
        return v


class DeleteAccountRequest(BaseModel):
    password: str


# ----------------------------------------------------------------------- tasks
class TaskBase(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    priority: Priority = "medium"
    status: TaskStatus = "todo"
    category: str | None = Field(default=None, max_length=40)
    due_at: datetime | None = None
    estimated_minutes: int | None = Field(default=None, ge=0, le=1440)
    goal_id: uuid.UUID | None = None


class TaskCreate(TaskBase):
    pass


class TaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    priority: Priority | None = None
    status: TaskStatus | None = None
    category: str | None = Field(default=None, max_length=40)
    due_at: datetime | None = None
    estimated_minutes: int | None = Field(default=None, ge=0, le=1440)
    goal_id: uuid.UUID | None = None


class TaskOut(ORMModel):
    id: uuid.UUID
    title: str
    description: str | None
    priority: str
    status: str
    category: str | None
    due_at: datetime | None
    estimated_minutes: int | None
    goal_id: uuid.UUID | None
    created_at: datetime
    completed_at: datetime | None


# ---------------------------------------------------------------- transactions
class TransactionBase(BaseModel):
    type: TxType
    category: str = Field(min_length=1, max_length=40)
    amount: float = Field(gt=0, le=1_000_000_000)
    currency: str = Field(default="EGP", min_length=3, max_length=3)
    transaction_date: date
    description: str | None = None


class TransactionCreate(TransactionBase):
    pass


class TransactionUpdate(BaseModel):
    type: TxType | None = None
    category: str | None = Field(default=None, min_length=1, max_length=40)
    amount: float | None = Field(default=None, gt=0, le=1_000_000_000)
    currency: str | None = Field(default=None, min_length=3, max_length=3)
    transaction_date: date | None = None
    description: str | None = None


class TransactionOut(ORMModel):
    id: uuid.UUID
    type: str
    category: str
    amount: float
    currency: str
    transaction_date: date
    description: str | None
    created_at: datetime


class BudgetCreate(BaseModel):
    category: str = Field(min_length=1, max_length=40)
    limit_amount: float = Field(gt=0, le=1_000_000_000)
    currency: str = Field(default="EGP", min_length=3, max_length=3)
    period: Period = "monthly"


class BudgetUpdate(BaseModel):
    limit_amount: float | None = Field(default=None, gt=0, le=1_000_000_000)
    currency: str | None = Field(default=None, min_length=3, max_length=3)


class BudgetOut(ORMModel):
    id: uuid.UUID
    category: str
    limit_amount: float
    currency: str
    period: str


# ---------------------------------------------------------------------- habits
class HabitCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    frequency: Frequency = "daily"
    target_per_week: int = Field(default=7, ge=1, le=7)
    color: str = Field(default="green", max_length=20)


class HabitUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    frequency: Frequency | None = None
    target_per_week: int | None = Field(default=None, ge=1, le=7)
    color: str | None = Field(default=None, max_length=20)
    is_active: bool | None = None


class HabitLogIn(BaseModel):
    log_date: date
    completed: bool = True


class HabitLogOut(ORMModel):
    id: uuid.UUID
    log_date: date
    completed: bool


class HabitOut(ORMModel):
    id: uuid.UUID
    name: str
    frequency: str
    target_per_week: int
    color: str
    is_active: bool
    created_at: datetime
    logs: list[HabitLogOut] = []


# ----------------------------------------------------------------------- goals
class MilestoneIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    due_date: date | None = None
    position: int = 0


class MilestoneUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    due_date: date | None = None
    is_done: bool | None = None
    position: int | None = None


class MilestoneOut(ORMModel):
    id: uuid.UUID
    title: str
    due_date: date | None
    is_done: bool
    position: int


class GoalCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    target_date: date | None = None
    status: GoalStatus = "active"


class GoalUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    target_date: date | None = None
    status: GoalStatus | None = None
    progress: int | None = Field(default=None, ge=0, le=100)


class GoalOut(ORMModel):
    id: uuid.UUID
    title: str
    description: str | None
    target_date: date | None
    progress: int
    status: str
    created_at: datetime
    milestones: list[MilestoneOut] = []
    task_count: int = 0
    tasks_done: int = 0


# ------------------------------------------------------------------- assistant
class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
    conversation_id: uuid.UUID | None = None


class ChatMessageOut(ORMModel):
    id: uuid.UUID
    role: str
    content: str
    created_at: datetime


class ChatResponse(BaseModel):
    conversation_id: uuid.UUID
    reply: str
    used: list[str] = []
    suggestions: list[str] = []


class ConversationOut(ORMModel):
    id: uuid.UUID
    title: str
    created_at: datetime
    messages: list[ChatMessageOut] = []


# ----------------------------------------------------------------- appointments
class EventCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    starts_at: datetime
    ends_at: datetime | None = None
    all_day: bool = False
    location: str | None = Field(default=None, max_length=200)
    notes: str | None = None
    task_id: uuid.UUID | None = None

    @model_validator(mode="after")
    def fill_and_check_end(self):
        if self.ends_at is None:
            # An untimed block still needs an end so the grid can draw it.
            span = 24 * 60 if self.all_day else 60
            self.ends_at = self.starts_at + timedelta(minutes=span)
        if self.ends_at < self.starts_at:
            raise ValueError("ends_at must be after starts_at")
        return self


class EventUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    done: bool | None = None
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    all_day: bool | None = None
    location: str | None = Field(default=None, max_length=200)
    notes: str | None = None
    task_id: uuid.UUID | None = None


class EventOut(ORMModel):
    id: uuid.UUID
    title: str
    starts_at: datetime
    ends_at: datetime
    all_day: bool
    location: str | None
    notes: str | None
    task_id: uuid.UUID | None
    done_at: datetime | None = None
    created_at: datetime


class DeleteAccountRequest(BaseModel):
    """Closing your own account asks for the password, so a borrowed session
    cannot wipe someone's data."""

    password: str = Field(min_length=1, max_length=200)


class NotificationOut(ORMModel):
    id: uuid.UUID
    kind: str
    title: str
    body: str | None
    link: str
    created_at: datetime
    read_at: datetime | None


class NotificationFeed(BaseModel):
    items: list[NotificationOut]
    unread: int
