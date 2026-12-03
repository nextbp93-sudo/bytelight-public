from pathlib import Path
import secrets
from pydantic_settings import BaseSettings, SettingsConfigDict
from pwdlib import PasswordHash

ROOT = Path(__file__).resolve().parent.parent

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore")
    database_url: str = f"sqlite:///{(ROOT / 'data' / 'corvid.db').as_posix()}"
    owner_password: str = ""
    # OWNER_PASSWORD is a development-friendly password hash.  Hosted secret
    # stores may instead provide OWNER_PASSPHRASE as an ordinary secret.
    owner_passphrase: str = ""
    session_secret: str = ""
    # Leave blank in hosted environments to infer the public request URL.
    public_base_url: str = ""
    tick_minutes: int = 5
    production: bool = False
    allowed_origins: str = ""
    vapid_public_key: str = ""
    vapid_private_key: str = ""
    vapid_subject: str = "mailto:rook@localhost"
    mobile_session_days: int = 365
    oauth_access_hours: int = 24
    oauth_refresh_days: int = 365

settings = Settings()
_password_hash = PasswordHash.recommended()

def verify_owner_passphrase(value: str) -> bool:
    """Verify the Den passphrase without exposing its stored representation."""
    if settings.owner_passphrase:
        return secrets.compare_digest(value, settings.owner_passphrase)
    return bool(settings.owner_password) and _password_hash.verify(value, settings.owner_password)

def sqlalchemy_database_url() -> str:
    """Make Render's standard PostgreSQL URL explicit for SQLAlchemy/psycopg."""
    if settings.database_url.startswith("postgresql://"):
        return settings.database_url.replace("postgresql://", "postgresql+psycopg://", 1)
    return settings.database_url
