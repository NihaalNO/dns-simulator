import logging
from datetime import datetime, timezone
from typing import Any, Dict, Optional
import uuid

from sqlalchemy import (
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    create_engine,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker
from sqlalchemy.types import JSON

from app.config import get_settings

logger = logging.getLogger("domainflow.database")


class Base(DeclarativeBase):
    pass


# Use JSONB on PostgreSQL and generic JSON elsewhere
JSONType = JSON().with_variant(JSONB(), "postgresql")


class DNSQueryModel(Base):
    __tablename__ = "dns_queries"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True
    )
    domain: Mapped[str] = mapped_column(String(255), nullable=False)
    record_type: Mapped[str] = mapped_column(String(10), nullable=False)
    resolved_value: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    response_status: Mapped[str] = mapped_column(String(32), nullable=False)
    latency_ms: Mapped[float] = mapped_column(Float, nullable=False)
    cache_status: Mapped[str] = mapped_column(String(16), nullable=False, default="MISS")
    source_type: Mapped[str] = mapped_column(String(16), nullable=False)
    resolver_used: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )


class DNSCacheModel(Base):
    __tablename__ = "dns_cache"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    domain: Mapped[str] = mapped_column(String(255), nullable=False)
    record_type: Mapped[str] = mapped_column(String(10), nullable=False)
    response_data: Mapped[Dict[str, Any]] = mapped_column(JSONType, nullable=False)
    ttl_seconds: Mapped[int] = mapped_column(Integer, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )


class SimulationSessionModel(Base):
    __tablename__ = "simulation_sessions"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True
    )
    domain: Mapped[str] = mapped_column(String(255), nullable=False)
    resolution_mode: Mapped[str] = mapped_column(String(16), nullable=False)
    simulation_status: Mapped[str] = mapped_column(String(24), nullable=False, default="completed")
    simulation_data: Mapped[Dict[str, Any]] = mapped_column(JSONType, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )


class ApplicationSettingModel(Base):
    __tablename__ = "application_settings"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True
    )
    setting_key: Mapped[str] = mapped_column(String(64), nullable=False)
    setting_value: Mapped[Any] = mapped_column(JSONType, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )


class UserModel(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    role: Mapped[str] = mapped_column(String(32), nullable=False, default="learner")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )


class UserSessionModel(Base):
    __tablename__ = "user_sessions"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    token_hash: Mapped[str] = mapped_column(String(128), unique=True, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )


class DatabaseManager:
    def __init__(self) -> None:
        self.engine = None
        self.SessionLocal: Optional[sessionmaker[Session]] = None
        self.connected = False
        self.configured = False
        self.last_error: Optional[str] = None
        self._init_connection()

    @staticmethod
    def _normalize_db_url(raw_url: str) -> str:
        url = raw_url.strip()
        if url.startswith("postgres://"):
            url = "postgresql+psycopg://" + url[len("postgres://") :]
        elif url.startswith("postgresql://"):
            url = "postgresql+psycopg://" + url[len("postgresql://") :]
        return url

    def _init_connection(self) -> None:
        settings = get_settings()
        raw_url = (settings.database_url or "").strip()
        if not raw_url:
            self.configured = False
            logger.info("DATABASE_URL not set. Running in-memory persistence.")
            return

        self.configured = True
        db_url = self._normalize_db_url(raw_url)
        connect_args: Dict[str, Any] = {}
        if db_url.startswith("postgresql+psycopg://"):
            # Disable server-side prepared statements for Supabase PgBouncer transaction pooler (:6543)
            connect_args["prepare_threshold"] = None

        try:
            self.engine = create_engine(
                db_url,
                pool_pre_ping=True,
                pool_size=5,
                max_overflow=10,
                connect_args=connect_args,
            )
            with self.engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            self.SessionLocal = sessionmaker(bind=self.engine, autoflush=False, autocommit=False)
            self.connected = True
            self.last_error = None
            logger.info("Connected to PostgreSQL database successfully.")
        except Exception as exc:
            self.last_error = type(exc).__name__
            logger.warning("Failed to connect to PostgreSQL (%s). Falling back to in-memory persistence.", exc)
            self.engine = None
            self.SessionLocal = None
            self.connected = False

    def get_session(self) -> Optional[Session]:
        if not self.connected or self.SessionLocal is None:
            return None
        return self.SessionLocal()


db_manager = DatabaseManager()
