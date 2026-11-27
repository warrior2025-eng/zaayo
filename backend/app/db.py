"""Database connection.

- Agar env me DATABASE_URL hai (Neon Postgres) to wahi use hoga.
- Nahi hai to local SQLite file backend/zaayo.db (Vercel pe /tmp/zaayo.db, kyunki baaki disk read-only hai).
"""
import os
from pathlib import Path

from dotenv import load_dotenv
from sqlmodel import Session, SQLModel, create_engine

BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env")  # local .env (agar hai). Secrets kabhi code me nahi.

ON_VERCEL = bool(os.getenv("VERCEL"))


def get_database_url() -> str:
    # Vercel ka Neon integration DATABASE_URL (ya POSTGRES_URL) khud set karta hai
    url = (os.getenv("DATABASE_URL") or os.getenv("POSTGRES_URL") or "").strip()
    if not url:
        db_file = Path("/tmp/zaayo.db") if ON_VERCEL else BACKEND_DIR / "zaayo.db"
        return f"sqlite:///{db_file.as_posix()}"
    # Kuch providers "postgres://" dete hain, SQLAlchemy ko "postgresql://" chahiye
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://"):]
    # Naya SQLAlchemy default me psycopg (v3) dhoondhta hai; hum psycopg2-binary use karte hain
    if url.startswith("postgresql://"):
        url = "postgresql+psycopg2://" + url[len("postgresql://"):]
    return url


DATABASE_URL = get_database_url()
IS_SQLITE = DATABASE_URL.startswith("sqlite")

engine = create_engine(
    DATABASE_URL,
    # SQLite ko multiple threads se use karne ke liye
    connect_args={"check_same_thread": False} if IS_SQLITE else {},
    # Neon idle connections band kar deta hai; pre_ping + recycle se dead connection ka error nahi aata
    pool_pre_ping=True,
    pool_recycle=300,
)


def create_db() -> None:
    from . import models  # noqa: F401  (tables register karne ke liye import)

    SQLModel.metadata.create_all(engine)


def get_session():
    """FastAPI dependency: har request ke liye ek DB session."""
    with Session(engine) as session:
        yield session
