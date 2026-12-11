from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.document import Document
from app.models.user import User
from app.routers.documents import get_current_user
from app.services import ai
from app.services.pdf_text import extract_text


router = APIRouter(prefix="/chat", tags=["AI Chat"])

MAX_QUESTION_LENGTH = 4000


class ChatHistoryItem(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    document_ids: list[int] = Field(min_length=1)
    message: str = Field(min_length=1, max_length=MAX_QUESTION_LENGTH)
    history: list[ChatHistoryItem] = Field(default_factory=list)


@router.get("/status")
def chat_status(current_user: User = Depends(get_current_user)):
    return {
        "configured": ai.is_configured(),
        "model": ai.model_name(),
    }


@router.post("/messages")
def send_message(
    data: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    question = data.message.strip()

    if not question:
        raise HTTPException(status_code=400, detail="The message is empty")

    document_ids = list(dict.fromkeys(data.document_ids))

    documents = (
        db.query(Document)
        .filter(
            Document.id.in_(document_ids),
            Document.user_id == current_user.id,
        )
        .all()
    )

    if len(documents) != len(document_ids):
        raise HTTPException(
            status_code=404,
            detail="Some selected documents were not found",
        )

    if not ai.is_configured():
        raise HTTPException(
            status_code=503,
            detail=(
                "AI chat is not configured. "
                "Add AI_API_KEY to backend/.env."
            ),
        )

    with_text: list[tuple[str, str]] = []
    empty_documents: list[str] = []

    for document in documents:
        text = extract_text(document.path)

        if text:
            with_text.append((document.filename, text))
        else:
            empty_documents.append(document.filename)

    if not with_text:
        raise HTTPException(
            status_code=400,
            detail=(
                "No readable text was found in the selected documents. "
                "The PDF may be a scan without a text layer."
            ),
        )

    messages = ai.build_messages(
        question,
        [item.model_dump() for item in data.history],
        with_text,
    )

    try:
        answer = ai.chat_completion(messages)
    except ai.AIConfigError as error:
        raise HTTPException(status_code=503, detail=str(error))
    except ai.AIRequestError as error:
        raise HTTPException(status_code=502, detail=str(error))

    _, used_filenames = ai.build_context(with_text)

    return {
        "reply": answer,
        "model": ai.model_name(),
        "sources": used_filenames,
        "skipped_documents": empty_documents,
    }
