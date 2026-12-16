from __future__ import annotations

import base64
import mimetypes
import secrets
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path

import jwt
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .config import ROOT, settings, verify_owner_passphrase
from .service import (
    accept_dice,
    act,
    add_treasure,
    create_profile,
    dice_state,
    list_profiles,
    open_dice,
    profile_snapshot,
    pull_tug,
    roll_dice,
    seed_first_home,
    tug_state,
    update_room,
)
from .storage import CreatureProfile
from .storage import CreatureMedia, Session, init_db, session_scope, utcnow

WEB = ROOT / "web"
mimetypes.add_type("image/webp", ".webp")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    seed_first_home()
    if settings.production and (not settings.session_secret or not (settings.owner_passphrase or settings.owner_password)):
        raise RuntimeError("Production needs a session secret and owner passphrase.")
    yield


app = FastAPI(title="Monster House", docs_url=None, redoc_url=None, lifespan=lifespan)
app.mount("/static", StaticFiles(directory=WEB), name="static")


@app.middleware("http")
async def private_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Content-Security-Policy"] = "frame-ancestors 'self' https://*.ts.net http://localhost:* http://127.0.0.1:*"
    return response


class LoginBody(BaseModel):
    password: str = Field(min_length=8, max_length=256)


class ProfileBody(BaseModel):
    name: str = Field(min_length=1, max_length=40, pattern=r"^[^<>]{1,40}$")
    keeper_names: list[str] = Field(default_factory=list, max_length=4)
    temperament: str = Field(default="mischievous", pattern="^(mischievous|cuddly|curious|shy|wild)$")
    kind: str = Field(default="custom_monster", min_length=1, max_length=40, pattern=r"^[a-z0-9_-]+$")


class ActionBody(BaseModel):
    text: str = Field(default="", max_length=280)


class TreasureBody(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    note: str = Field(default="", max_length=280)


MEDIA_RULES = {
    "face": ({"image/png", "image/jpeg", "image/webp", "image/gif"}, 4 * 1024 * 1024),
    "idle": ({"video/mp4", "video/webm", "video/quicktime"}, 15 * 1024 * 1024),
    "call": ({"audio/mpeg", "audio/mp4", "audio/aac", "audio/ogg", "audio/wav", "audio/webm"}, 3 * 1024 * 1024),
    # Habitats (2026-12-14): a still picture or a short moving loop.
    "wallpaper": ({"image/png", "image/jpeg", "image/webp", "image/gif", "video/mp4", "video/webm", "video/quicktime"}, 20 * 1024 * 1024),
}


def token() -> str:
    return jwt.encode(
        {"sub": "owner", "exp": datetime.now(timezone.utc) + timedelta(days=settings.mobile_session_days)},
        settings.session_secret,
        algorithm="HS256",
    )


def identity(request: Request) -> None:
    if not settings.owner_passphrase and not settings.owner_password and not settings.production:
        return
    raw = request.cookies.get("monster_house_session")
    if not raw:
        raise HTTPException(401, "Please unlock your Monster House.")
    try:
        jwt.decode(raw, settings.session_secret, algorithms=["HS256"])
    except jwt.PyJWTError as exc:
        raise HTTPException(401, "Your Monster House session expired.") from exc


def csrf(request: Request) -> None:
    if not settings.owner_passphrase and not settings.owner_password and not settings.production:
        return
    if request.headers.get("x-csrf-token") != request.cookies.get("monster_house_csrf"):
        raise HTTPException(403, "Please refresh and try again.")


def media_summary(profile_id: str) -> dict:
    with Session() as session:
        rows = {row.kind: row for row in session.query(CreatureMedia).filter(CreatureMedia.profile_id == profile_id).all()}
        return {
            kind: (
                {"url": f"/api/profiles/{profile_id}/media/{kind}?v={int(rows[kind].updated_at.timestamp())}", "mime": rows[kind].mime, "size": rows[kind].size}
                if kind in rows
                else None
            )
            for kind in MEDIA_RULES
        }


@app.get("/health")
def health():
    return {"ok": True, "service": "monster-house"}


@app.get("/")
def home():
    return FileResponse(WEB / "index.html", headers={"Cache-Control": "no-cache"})


@app.post("/api/session/login")
def login(body: LoginBody, response: Response):
    if not verify_owner_passphrase(body.password):
        raise HTTPException(401, "That passphrase did not open the House.")
    csrf_value = secrets.token_urlsafe(32)
    response.set_cookie("monster_house_session", token(), httponly=True, secure=settings.production, samesite="lax", max_age=settings.mobile_session_days * 86400)
    response.set_cookie("monster_house_csrf", csrf_value, secure=settings.production, samesite="lax", max_age=settings.mobile_session_days * 86400)
    return {"ok": True, "csrf_token": csrf_value}


@app.get("/api/bootstrap")
def bootstrap(request: Request):
    identity(request)
    profiles = list_profiles()
    return {
        "profiles": profiles,
        "active": profiles[0]["id"] if profiles else None,
        "allow_new_monsters": settings.allow_new_monsters,
    }


@app.get("/api/session")
def session_status(request: Request):
    try:
        identity(request)
    except HTTPException:
        return {"unlocked": False}
    return {"unlocked": True}


@app.post("/api/profiles")
def new_profile(body: ProfileBody, request: Request):
    identity(request)
    csrf(request)
    if not settings.allow_new_monsters:
        raise HTTPException(403, "The House isn't taking new residents yet.")
    return create_profile(body.name, body.keeper_names, body.temperament, body.kind)


@app.get("/api/profiles/{profile_id}")
def get_profile(profile_id: str, request: Request):
    identity(request)
    try:
        result = profile_snapshot(profile_id)
    except KeyError as exc:
        raise HTTPException(404, str(exc)) from exc
    result["media"] = media_summary(profile_id)
    return result


@app.post("/api/profiles/{profile_id}/actions/{action}")
def action(profile_id: str, action: str, body: ActionBody, request: Request):
    identity(request)
    csrf(request)
    try:
        result = act(profile_id, action, body.text)
    except KeyError as exc:
        raise HTTPException(404, str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    return {"message": result.message, "state": result.state}


@app.post("/api/profiles/{profile_id}/treasures")
def treasure(profile_id: str, body: TreasureBody, request: Request):
    identity(request)
    csrf(request)
    try:
        return add_treasure(profile_id, body.name, body.note)
    except KeyError as exc:
        raise HTTPException(404, str(exc)) from exc


@app.get("/api/profiles/{profile_id}/media/{kind}")
def get_media(profile_id: str, kind: str, request: Request):
    identity(request)
    if kind not in MEDIA_RULES:
        raise HTTPException(404, "Unknown media slot.")
    with Session() as session:
        row = session.query(CreatureMedia).filter(CreatureMedia.profile_id == profile_id, CreatureMedia.kind == kind).one_or_none()
        if not row:
            raise HTTPException(404, "Nothing has been placed here yet.")
        return Response(base64.b64decode(row.data), media_type=row.mime, headers={"Cache-Control": "private, max-age=31536000, immutable"})


@app.put("/api/profiles/{profile_id}/media/{kind}")
async def put_media(profile_id: str, kind: str, request: Request):
    identity(request)
    csrf(request)
    if kind not in MEDIA_RULES:
        raise HTTPException(404, "Unknown media slot.")
    allowed, limit = MEDIA_RULES[kind]
    mime = (request.headers.get("content-type") or "").split(";")[0].strip().lower()
    if mime not in allowed:
        raise HTTPException(415, "That file type does not fit this slot.")
    body = await request.body()
    if not body:
        raise HTTPException(400, "The file was empty.")
    if len(body) > limit:
        raise HTTPException(413, f"That file is too large (limit {limit // 1048576} MB).")
    try:
        profile_snapshot(profile_id)
    except KeyError as exc:
        raise HTTPException(404, str(exc)) from exc
    with session_scope() as session:
        row = session.query(CreatureMedia).filter(CreatureMedia.profile_id == profile_id, CreatureMedia.kind == kind).one_or_none()
        if not row:
            row = CreatureMedia(profile_id=profile_id, kind=kind)
        row.mime = mime
        row.data = base64.b64encode(body).decode("ascii")
        row.size = len(body)
        row.updated_at = utcnow()
        session.add(row)
    return media_summary(profile_id)



# ---------------------------------------------------------------------------
# Games and room customization
# ---------------------------------------------------------------------------


class RoomBody(BaseModel):
    name: str | None = Field(default=None, max_length=40)
    accent: str | None = None
    glow: str | None = None
    ink: str | None = None
    surface: str | None = None
    habitat: str | None = None
    see_through: int | None = None
    color_mode: str | None = None


class DiceOpenBody(BaseModel):
    side: str = Field(pattern="^(over|under)$")
    stake: str = Field(default="", max_length=100)


def player_for(request: Request, profile_id: str) -> str:
    """Who is acting: a companion bearer token speaks for the second keeper;
    the unlocked web session speaks for the first."""
    from .service import keeper_slug

    auth = request.headers.get("authorization", "")
    with Session() as session:
        profile = session.get(CreatureProfile, profile_id)
        if not profile:
            raise HTTPException(404, "That monster does not live here.")
        keepers = profile.keeper_names or []
    if auth.startswith("Bearer "):
        if not settings.companion_token or not secrets.compare_digest(auth[7:], settings.companion_token):
            raise HTTPException(401, "That key doesn't fit this House.")
        if len(keepers) < 2:
            raise HTTPException(403, "This monster has no second keeper.")
        return keeper_slug(keepers[1])
    identity(request)
    csrf(request)
    if not keepers:
        raise HTTPException(403, "This monster has no keepers yet.")
    return keeper_slug(keepers[0])


def game_call(fn, *args):
    try:
        return fn(*args)
    except KeyError as exc:
        raise HTTPException(404, str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


def reader(request: Request) -> None:
    auth = request.headers.get("authorization", "")
    if auth.startswith("Bearer ") and settings.companion_token and secrets.compare_digest(auth[7:], settings.companion_token):
        return
    identity(request)


@app.patch("/api/profiles/{profile_id}/room")
def patch_room(profile_id: str, body: RoomBody, request: Request):
    identity(request)
    csrf(request)
    return game_call(update_room, profile_id, body.model_dump())


@app.get("/api/profiles/{profile_id}/tug")
def get_tug(profile_id: str, request: Request):
    reader(request)
    return game_call(tug_state, profile_id)


@app.post("/api/profiles/{profile_id}/tug/pull")
def post_tug(profile_id: str, request: Request):
    return game_call(pull_tug, profile_id, player_for(request, profile_id))


@app.get("/api/profiles/{profile_id}/dice")
def get_dice(profile_id: str, request: Request):
    reader(request)
    return game_call(dice_state, profile_id)


@app.post("/api/profiles/{profile_id}/dice/open")
def post_dice_open(profile_id: str, body: DiceOpenBody, request: Request):
    return game_call(open_dice, profile_id, player_for(request, profile_id), body.side, body.stake)


@app.post("/api/profiles/{profile_id}/dice/accept")
def post_dice_accept(profile_id: str, request: Request):
    return game_call(accept_dice, profile_id, player_for(request, profile_id))


@app.post("/api/profiles/{profile_id}/dice/roll")
def post_dice_roll(profile_id: str, request: Request):
    return game_call(roll_dice, profile_id, player_for(request, profile_id))
