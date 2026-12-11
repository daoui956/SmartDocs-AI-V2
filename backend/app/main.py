from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import Base, engine
from app.models.user import User
from app.models.document import Document

from app.routers.auth import router as auth_router
from app.routers.documents import router as documents_router
from app.routers.chat import router as chat_router


app = FastAPI(
    title="SmartDocs AI API",
    description="Intelligent Distributed Document Search Platform",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

Base.metadata.create_all(bind=engine)

app.include_router(auth_router)
app.include_router(documents_router)
app.include_router(chat_router)


@app.get("/")
def home():
    return {"message": "SmartDocs AI API is running"}


@app.get("/health")
def health():
    return {"status": "healthy", "database": "connected"}