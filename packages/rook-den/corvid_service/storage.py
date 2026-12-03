"""The only database boundary. The engine never knows which database is used."""
from __future__ import annotations
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from sqlalchemy import Boolean, DateTime, Integer, JSON, String, Text, UniqueConstraint, create_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker
from .config import settings, sqlalchemy_database_url

class Base(DeclarativeBase): pass
class PetProfile(Base):
    """One independently-lived creature in a shared monster household."""
    __tablename__ = "pet_profile"
    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    name: Mapped[str] = mapped_column(String(40))
    keeper_names: Mapped[list] = mapped_column(JSON, default=list)
    theme: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
class PetRecord(Base):
    __tablename__ = "pet_state"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    profile_id: Mapped[str] = mapped_column(String(40), unique=True, index=True, default="rook")
    state: Mapped[dict] = mapped_column(JSON)
    version: Mapped[int] = mapped_column(Integer, default=0)
    last_tick_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
class Activity(Base):
    __tablename__ = "activity"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    profile_id: Mapped[str] = mapped_column(String(40), index=True, default="rook")
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    source: Mapped[str] = mapped_column(String(16))
    action: Mapped[str] = mapped_column(String(64))
    summary: Mapped[str] = mapped_column(Text)
    details: Mapped[dict] = mapped_column(JSON, default=dict)
class PushSubscription(Base):
    __tablename__ = "push_subscription"
    endpoint: Mapped[str] = mapped_column(Text, primary_key=True)
    subscription: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
class SchemeRecord(Base):
    __tablename__ = "scheme_state"
    __table_args__ = (UniqueConstraint("profile_id", "scheme_kind", name="uq_scheme_state_profile_kind"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    profile_id: Mapped[str] = mapped_column(String(40), index=True, default="rook")
    scheme_kind: Mapped[str] = mapped_column(String(32), index=True, default="legacy")
    state: Mapped[dict] = mapped_column(JSON)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
class OutsideOffering(Base):
    __tablename__ = "outside_offering"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    profile_id: Mapped[str] = mapped_column(String(40), index=True, default="rook")
    name: Mapped[str] = mapped_column(String(80))
    note: Mapped[str] = mapped_column(String(280), default="")
    image_data: Mapped[str] = mapped_column(Text)
    rook_name: Mapped[str] = mapped_column(String(120))
    verdict: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
class NestEgg(Base):
    __tablename__ = "nest_egg"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    profile_id: Mapped[str] = mapped_column(String(40), index=True, default="rook")
    gift_from: Mapped[str] = mapped_column(String(80))
    note: Mapped[str] = mapped_column(String(280), default="")
    image_data: Mapped[str] = mapped_column(Text)
    placed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    hatch_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    creature_key: Mapped[str] = mapped_column(String(40))
    hatched_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
class PetMedia(Base):
    """Keeper-uploaded look for the pet: still face, idle loop, and call sound."""
    __tablename__ = "pet_media"
    __table_args__ = (UniqueConstraint("profile_id", "kind", name="uq_pet_media_profile_kind"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    profile_id: Mapped[str] = mapped_column(String(40), index=True, default="rook")
    kind: Mapped[str] = mapped_column(String(16))
    mime: Mapped[str] = mapped_column(String(64))
    data: Mapped[str] = mapped_column(Text)  # base64; keeps hosted Postgres the only store
    size: Mapped[int] = mapped_column(Integer)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
class OAuthClient(Base):
    __tablename__ = "oauth_client"
    client_id: Mapped[str] = mapped_column(String(128), primary_key=True)
    redirect_uris: Mapped[list] = mapped_column(JSON)
    scopes: Mapped[str] = mapped_column(String(256), default="mcp")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
class OAuthCode(Base):
    __tablename__ = "oauth_code"
    code_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    client_id: Mapped[str] = mapped_column(String(128), index=True)
    redirect_uri: Mapped[str] = mapped_column(Text)
    code_challenge: Mapped[str] = mapped_column(String(256))
    scopes: Mapped[str] = mapped_column(String(256))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    used: Mapped[bool] = mapped_column(Boolean, default=False)
class OAuthToken(Base):
    __tablename__ = "oauth_token"
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    token_type: Mapped[str] = mapped_column(String(16))
    client_id: Mapped[str] = mapped_column(String(128), index=True)
    scopes: Mapped[str] = mapped_column(String(256))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    revoked: Mapped[bool] = mapped_column(Boolean, default=False)

DATABASE_URL = sqlalchemy_database_url()
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {})
Session = sessionmaker(bind=engine, expire_on_commit=False)
def utcnow(): return datetime.now(timezone.utc)
def init_db():
    if settings.database_url.startswith("sqlite"): (Path(settings.database_url.removeprefix("sqlite:///"))).parent.mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(engine)
@contextmanager
def locked_session():
    """Serialize SQLite writers; PostgreSQL additionally locks the pet row."""
    session = Session()
    try:
        if settings.database_url.startswith("sqlite"): session.connection().exec_driver_sql("BEGIN IMMEDIATE")
        yield session
        session.commit()
    except Exception:
        session.rollback(); raise
    finally: session.close()
