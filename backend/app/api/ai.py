"""The AI life assistant and the analytics it exposes as endpoints."""
import uuid

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.ai.provider import generate_reply
from app.ai.snapshot import build_snapshot
from app.api.deps import get_current_user, owned_or_404
from app.database.base import get_db
from app.models import AIConversation, AIMessage, User
from app.schemas import ChatRequest, ChatResponse, ConversationOut

router = APIRouter(prefix="/api/ai", tags=["ai"])


@router.post("/chat", response_model=ChatResponse)
def chat(payload: ChatRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    snapshot = build_snapshot(db, user)
    result = generate_reply(payload.message, snapshot, user.language)

    conversation = None
    if payload.conversation_id:
        conversation = owned_or_404(db, AIConversation, payload.conversation_id, user.id, "Conversation")
    if conversation is None:
        conversation = AIConversation(user_id=user.id, title=payload.message[:80])
        db.add(conversation)
        db.flush()

    db.add(AIMessage(conversation_id=conversation.id, role="user", content=payload.message))
    db.add(AIMessage(conversation_id=conversation.id, role="assistant", content=result["reply"]))
    db.commit()

    return ChatResponse(
        conversation_id=conversation.id,
        reply=result["reply"],
        used=result["used"],
        suggestions=result["suggestions"],
    )


@router.get("/conversations", response_model=list[ConversationOut])
def list_conversations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    convos = db.scalars(
        select(AIConversation)
        .where(AIConversation.user_id == user.id)
        .order_by(AIConversation.created_at.desc())
        .limit(30)
    ).all()
    return convos


@router.get("/conversations/{conversation_id}", response_model=ConversationOut)
def get_conversation(
    conversation_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    convo = db.scalar(
        select(AIConversation)
        .where(AIConversation.id == conversation_id, AIConversation.user_id == user.id)
        .options(selectinload(AIConversation.messages))
    )
    if convo is None:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return convo


@router.delete("/conversations/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_conversation(
    conversation_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    convo = owned_or_404(db, AIConversation, conversation_id, user.id, "Conversation")
    db.delete(convo)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/daily-brief")
def daily_brief(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """The dashboard's short read of the day. Not stored as a conversation."""
    snapshot = build_snapshot(db, user)
    result = generate_reply("summary", snapshot, user.language)
    return {"reply": result["reply"], "used": result["used"]}


@router.get("/priorities")
def priorities(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    snapshot = build_snapshot(db, user)
    return snapshot["tasks"]["ranked"]


@router.get("/insights")
def insights(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    snapshot = build_snapshot(db, user)
    return {
        "finance": snapshot["finance"],
        "habits": snapshot["habits"],
        "goals": snapshot["goals"],
        "tasks": snapshot["tasks"],
    }
