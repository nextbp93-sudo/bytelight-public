from pathlib import Path
import secrets

from pydantic_settings import BaseSettings, SettingsConfigDict
from pwdlib import PasswordHash

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", env_prefix="MONSTER_HOUSE_", extra="ignore")

    database_url: str = f"sqlite:///{(DATA / 'monster-house.db').as_posix()}"
    owner_passphrase: str = ""
    owner_password: str = ""
    session_secret: str = ""
    production: bool = False
    mobile_session_days: int = 365
    seed_meepers: bool = True
    # The "welcome another monster" door stays shut until a first resident is proven.
    allow_new_monsters: bool = False
    # Bearer token for the second keeper (a companion) to take their turn in games.
    companion_token: str = ""


settings = Settings()
if settings.database_url.startswith("sqlite"):
    DATA.mkdir(parents=True, exist_ok=True)

_password_hash = PasswordHash.recommended()


def verify_owner_passphrase(value: str) -> bool:
    if settings.owner_passphrase:
        return secrets.compare_digest(value, settings.owner_passphrase)
    return bool(settings.owner_password) and _password_hash.verify(value, settings.owner_password)


def sqlalchemy_database_url() -> str:
    if settings.database_url.startswith("postgresql://"):
        return settings.database_url.replace("postgresql://", "postgresql+psycopg://", 1)
    return settings.database_url

