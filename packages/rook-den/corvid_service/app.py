from __future__ import annotations
import mimetypes
import secrets
import time
from collections import defaultdict, deque
from html import escape
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
import jwt
from fastapi import FastAPI, Form, HTTPException, Request, Response
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from uvicorn.middleware.proxy_headers import ProxyHeadersMiddleware
from .config import ROOT, settings, verify_owner_passphrase
from .storage import init_db, locked_session, Session, PetMedia
import base64
from .service import PetNotReady, pet_service
from .mcp_server import mcp
from .oauth import approve, exchange, extend_refresh_tokens, register_client, verify_access_token

WEB = ROOT / "web"
mimetypes.add_type("image/webp", ".webp")
attempts: dict[str, deque[float]] = defaultdict(deque)
def rate_limit(request: Request, bucket: str, limit: int = 8, window: int = 300):
    key=f"{bucket}:{request.client.host if request.client else 'unknown'}"; now=time.monotonic(); values=attempts[key]
    while values and values[0] < now-window: values.popleft()
    if len(values) >= limit: raise HTTPException(429,"Too many attempts. Please wait a few minutes and try again.")
    values.append(now)
@asynccontextmanager
async def lifespan(_):
    init_db()
    extend_refresh_tokens()
    if settings.production and (not (settings.owner_password or settings.owner_passphrase) or not settings.session_secret):
        raise RuntimeError("Production needs OWNER_PASSWORD or OWNER_PASSPHRASE and SESSION_SECRET.")
    if settings.production and settings.database_url.startswith("sqlite"):
        raise RuntimeError("Production needs a hosted PostgreSQL database.")
    async with mcp.session_manager.run():
        yield

app = FastAPI(title="Corvid Den", docs_url=None, redoc_url=None, lifespan=lifespan)
app.add_middleware(ProxyHeadersMiddleware, trusted_hosts="*")
app.mount("/static", StaticFiles(directory=WEB), name="static")
def public_base(request: Request) -> str:
    return settings.public_base_url.rstrip("/") if settings.public_base_url else str(request.base_url).rstrip("/")
@app.middleware("http")
async def protect_mcp(request: Request, call_next):
    if request.url.path.startswith("/mcp"):
        try:
            claims = identity(request)
            if "mcp" not in claims.get("scope", "").split(): raise HTTPException(403, "This token cannot use MCP.")
        except HTTPException as exc:
            return JSONResponse({"detail":exc.detail}, exc.status_code, headers={"WWW-Authenticate":f'Bearer resource_metadata="{public_base(request)}/.well-known/oauth-protected-resource/mcp"'})
    requested_profile=request.headers.get("x-pet-profile") or request.cookies.get("corvid_pet_profile") or "rook"
    try:
        with pet_service.use_profile(requested_profile): response=await call_next(request)
    except ValueError as exc:
        response=JSONResponse({"detail":str(exc)},422)
    response.headers["X-Content-Type-Options"]="nosniff"; response.headers["Referrer-Policy"]="no-referrer"
    frame_ancestors = [value for value in settings.frame_ancestors.replace(",", " ").split() if value]
    if frame_ancestors:
        response.headers["Content-Security-Policy"] = "frame-ancestors " + " ".join(frame_ancestors)
    else:
        response.headers["X-Frame-Options"]="DENY"
    if settings.production: response.headers["Strict-Transport-Security"]="max-age=31536000; includeSubDomains"
    return response
class Login(BaseModel): password: str = Field(min_length=8, max_length=256)
class Setup(BaseModel): name: str = Field(min_length=1,max_length=40,pattern=r"^[^<>]{1,40}$"); species_id: str
class ProfileCreate(Setup):
    keeper_names: list[str] = Field(default_factory=list,max_length=4)
    temperament: str = Field(default="mischievous",pattern="^(mischievous|cuddly|curious|shy|wild)$")
class ProfileUpdate(BaseModel):
    name: str = Field(min_length=1,max_length=40,pattern=r"^[^<>]{1,40}$")
    keeper_names: list[str] = Field(default_factory=list,max_length=4)
    theme: dict[str,str] = Field(default_factory=dict)
class TextAction(BaseModel): text: str = Field(min_length=1,max_length=280)
class Play(BaseModel): play_type: str = Field(min_length=1,max_length=40)
class DenMood(BaseModel): mood: str = Field(min_length=1,max_length=20)
class PushSubscriptionBody(BaseModel): subscription: dict
class PushUnsubscribeBody(BaseModel): endpoint: str = Field(min_length=10,max_length=2048)
class OutsideOfferingBody(BaseModel):
    name: str = Field(min_length=1,max_length=80)
    note: str = Field(default="",max_length=280)
    image_data: str = Field(min_length=32,max_length=1_400_000)
class NestEggBody(BaseModel):
    gift_from: str = Field(min_length=1,max_length=80)
    note: str = Field(default="",max_length=280)
    image_data: str = Field(min_length=32,max_length=600_000)
class TugPull(BaseModel): actor: str = Field(min_length=3,max_length=12)
class EvidenceBody(BaseModel): offering_id: int = Field(gt=0)
class RulingBody(BaseModel): ruling: str = Field(min_length=3,max_length=40)
class FlightResult(BaseModel): score: int = Field(ge=0,le=10000); coins: int = Field(ge=0,le=500)
class MarketPurchase(BaseModel): item_id: str = Field(min_length=2,max_length=40)
class PhotoCaseAction(BaseModel): offering_id: int = Field(gt=0); ruling: str | None = Field(default=None,max_length=40)
class OddsOpen(BaseModel): side: str = Field(pattern="^(over|under)$"); stake: str = Field(default="",max_length=100)
class Backup(BaseModel): backup: dict
def token(payload):
    if not settings.session_secret: raise HTTPException(500,"Server needs SESSION_SECRET in .env.")
    return jwt.encode({**payload,"exp":datetime.now(timezone.utc)+timedelta(days=settings.mobile_session_days)},settings.session_secret,algorithm="HS256")
def identity(request: Request):
    raw=request.cookies.get("corvid_session") or request.headers.get("authorization","").removeprefix("Bearer ")
    if not raw: raise HTTPException(401,"Please sign in to your private Den.")
    if request.headers.get("authorization", "").startswith("Bearer "):
        claims=verify_access_token(raw)
        if claims: return claims
    try: return jwt.decode(raw,settings.session_secret,algorithms=["HS256"])
    except jwt.PyJWTError: raise HTTPException(401,"Your private session has expired. Please sign in again.")
def csrf(request: Request):
    if request.headers.get("x-csrf-token") != request.cookies.get("corvid_csrf"): raise HTTPException(403,"Please refresh the page and try again.")
def pet_error(exc):
    if isinstance(exc, PetNotReady): raise HTTPException(409,str(exc))
    if isinstance(exc, ValueError): raise HTTPException(422,str(exc))
    raise exc
@app.exception_handler(PetNotReady)
async def pet_not_ready(_, exc): return JSONResponse({"detail":str(exc)},409)
@app.get("/health")
def health(): return {"ok":True,"service":"corvid-den"}
@app.get("/sw.js", include_in_schema=False)
def service_worker():
    return FileResponse(
        WEB / "sw.js",
        media_type="application/javascript",
        headers={"Cache-Control": "no-cache"},
    )
@app.get("/")
def home(): return FileResponse(WEB / "index.html")
@app.post("/api/session/login")
def login(body: Login, response: Response, request: Request):
    rate_limit(request,"mobile-login")
    if not verify_owner_passphrase(body.password): raise HTTPException(401,"That passphrase did not unlock the Den.")
    csrf_token=secrets.token_urlsafe(32); secure=settings.production
    session_age=settings.mobile_session_days*86400
    response.set_cookie("corvid_session",token({"sub":"owner","scope":"mobile mcp"}),httponly=True,secure=secure,samesite="strict",max_age=session_age)
    response.set_cookie("corvid_csrf",csrf_token,httponly=False,secure=secure,samesite="strict",max_age=session_age)
    return {"ok":True,"csrf_token":csrf_token}
@app.post("/api/session/logout")
def logout(response: Response): response.delete_cookie("corvid_session"); response.delete_cookie("corvid_csrf"); return {"ok":True}
@app.get("/api/bootstrap")
def bootstrap(request: Request):
    identity(request)
    from creatures import SPECIES_REGISTRY
    try: pet=pet_service.status()
    except PetNotReady: pet=None
    try: profile=pet_service.profile()
    except ValueError: profile=None
    return {"pet":pet,"profile":profile,"profiles":pet_service.profiles(),"species":[{"id":x.id,"name":x.display_name,"emoji":x.emoji,"description":x.description} for x in SPECIES_REGISTRY.values()]}
@app.post("/api/profiles")
def create_profile(body:ProfileCreate,request:Request):
    identity(request); csrf(request)
    try:return pet_service.create_profile(body.name,body.species_id,body.keeper_names,temperament=body.temperament)
    except Exception as e: pet_error(e)
@app.put("/api/profile")
def update_profile(body:ProfileUpdate,request:Request):
    identity(request); csrf(request)
    try:return pet_service.update_profile(body.name,body.keeper_names,body.theme)
    except Exception as e: pet_error(e)
@app.post("/api/setup")
def setup(body:Setup, request:Request):
    identity(request); csrf(request)
    try:return pet_service.setup(body.name.strip(),body.species_id)
    except Exception as e: pet_error(e)
# --- Keeper-uploaded appearance -------------------------------------------
# A keeper can give the pet its own face (still image), idle loop (short
# video), and call sound. Files travel as the raw request body with their own
# Content-Type, and are kept base64 in the database so a hosted Den with no
# persistent disk keeps them too. Anything not uploaded falls back to the
# Den's built-in art.
PET_MEDIA_RULES = {
    "face": ({"image/png", "image/jpeg", "image/webp", "image/gif"}, 4 * 1024 * 1024),
    "idle": ({"video/mp4", "video/webm", "video/quicktime"}, 15 * 1024 * 1024),
    "call": ({"audio/mpeg", "audio/mp4", "audio/x-m4a", "audio/aac", "audio/ogg", "audio/wav", "audio/x-wav", "audio/webm"}, 3 * 1024 * 1024),
    "wallpaper": ({"image/png", "image/jpeg", "image/webp", "image/gif"}, 8 * 1024 * 1024),
}
def _media_kind(kind: str):
    if kind not in PET_MEDIA_RULES: raise HTTPException(404, "Unknown appearance slot.")
    return PET_MEDIA_RULES[kind]
def _appearance_summary(session) -> dict:
    rows = {row.kind: row for row in session.query(PetMedia).filter(PetMedia.profile_id==pet_service.profile_id).all()}
    return {kind: ({"url": f"/api/appearance/{kind}?v={int(rows[kind].updated_at.timestamp())}", "mime": rows[kind].mime, "size": rows[kind].size} if kind in rows else None) for kind in PET_MEDIA_RULES}
@app.get("/api/appearance")
def appearance(request: Request):
    identity(request)
    session = Session()
    try: return _appearance_summary(session)
    finally: session.close()
@app.get("/api/appearance/{kind}")
def appearance_file(kind: str, request: Request):
    identity(request); _media_kind(kind)
    session = Session()
    try: row = session.query(PetMedia).filter(PetMedia.profile_id==pet_service.profile_id,PetMedia.kind==kind).one_or_none()
    finally: session.close()
    if not row: raise HTTPException(404, "Nothing uploaded here yet.")
    return Response(base64.b64decode(row.data), media_type=row.mime, headers={"Cache-Control": "private, max-age=31536000, immutable"})
@app.put("/api/appearance/{kind}")
async def upload_appearance(kind: str, request: Request):
    identity(request); csrf(request)
    allowed, limit = _media_kind(kind)
    mime = (request.headers.get("content-type") or "").split(";")[0].strip().lower()
    if mime not in allowed: raise HTTPException(415, "That file type does not fit this slot.")
    body = await request.body()
    if not body: raise HTTPException(400, "The file was empty.")
    if len(body) > limit: raise HTTPException(413, f"That file is too large (limit {limit // (1024*1024)} MB).")
    with locked_session() as session:
        row = session.query(PetMedia).filter(PetMedia.profile_id==pet_service.profile_id,PetMedia.kind==kind).one_or_none() or PetMedia(profile_id=pet_service.profile_id,kind=kind)
        row.mime = mime; row.data = base64.b64encode(body).decode("ascii"); row.size = len(body); row.updated_at = datetime.now(timezone.utc)
        session.add(row)
    session = Session()
    try: return _appearance_summary(session)
    finally: session.close()
@app.delete("/api/appearance/{kind}")
def clear_appearance(kind: str, request: Request):
    identity(request); csrf(request); _media_kind(kind)
    with locked_session() as session:
        row = session.query(PetMedia).filter(PetMedia.profile_id==pet_service.profile_id,PetMedia.kind==kind).one_or_none()
        if row: session.delete(row)
    session = Session()
    try: return _appearance_summary(session)
    finally: session.close()
@app.get("/api/status")
def status(request:Request): identity(request); return pet_service.status()
@app.get("/api/nest")
def nest(request:Request): identity(request); return pet_service.nest()
@app.get("/api/history")
def history(request:Request): identity(request); return pet_service.history()
@app.get("/api/activity")
def activity(request:Request): identity(request); return pet_service.activity()
@app.get("/api/caretaker-notes")
def caretaker_notes(request:Request): identity(request); return pet_service.caretaker_notes()
@app.post("/api/caretaker-notes")
def leave_caretaker_note(body:TextAction,request:Request):
    identity(request); csrf(request)
    try:return pet_service.leave_caretaker_note("jaclyn",body.text)
    except Exception as e: pet_error(e)
@app.get("/api/ritual")
def ritual(request:Request): identity(request); return pet_service.ritual()
@app.get("/api/rook-thread")
def rook_thread(request:Request): identity(request); return pet_service.thread()
@app.post("/api/rook-thread/nudge")
def nudge_rook_thread(request:Request):
    identity(request); csrf(request)
    try:return pet_service.nudge_thread("jaclyn")
    except Exception as e: pet_error(e)
@app.get("/api/locket-note")
def locket_note(request:Request): identity(request); return pet_service.locket_note()
@app.get("/api/memories")
def memories(request:Request): identity(request); return pet_service.memories()
@app.post("/api/den/mood")
def den_mood(body:DenMood,request:Request):
    identity(request); csrf(request)
    try:return pet_service.set_den_mood(body.mood)
    except Exception as e: pet_error(e)
@app.get("/api/away-event")
def away_event(request:Request): identity(request); return pet_service.away_event()
@app.get("/api/outside-offerings")
def outside_offerings(request:Request): identity(request); return pet_service.outside_offerings()
@app.get("/api/nesting")
def nesting(request:Request): identity(request); return pet_service.nesting()
@app.post("/api/nesting")
def place_egg(body:NestEggBody,request:Request):
    identity(request); csrf(request)
    try:return pet_service.place_egg("jaclyn",body.gift_from,body.note,body.image_data)
    except Exception as e: pet_error(e)
@app.post("/api/nesting/{egg_id}/hatch")
def hatch_egg(egg_id:int,request:Request):
    identity(request); csrf(request)
    try:return pet_service.hatch_egg("jaclyn",egg_id)
    except Exception as e: pet_error(e)
@app.post("/api/outside-offerings")
def add_outside_offering(body:OutsideOfferingBody,request:Request):
    identity(request); csrf(request)
    try:return pet_service.add_outside_offering("jaclyn",body.name,body.note,body.image_data)
    except Exception as e: pet_error(e)
@app.get("/api/tug-of-war")
def tug_of_war(request:Request): identity(request); return pet_service.tug_of_war()
@app.post("/api/tug-of-war/pull")
def tug_pull(body:TugPull,request:Request):
    identity(request); csrf(request)
    try:return pet_service.pull_tug(body.actor.lower())
    except Exception as e: pet_error(e)
@app.get("/api/crooked-dice")
def crooked_dice(request:Request): identity(request); return pet_service.odds()
@app.post("/api/crooked-dice/open")
def open_crooked_dice(body:OddsOpen,request:Request):
    identity(request); csrf(request)
    try:return pet_service.open_odds("jaclyn",body.side,body.stake)
    except Exception as e: pet_error(e)
@app.post("/api/crooked-dice/accept")
def accept_crooked_dice(request:Request):
    identity(request); csrf(request)
    try:return pet_service.accept_odds("jaclyn")
    except Exception as e: pet_error(e)
@app.post("/api/crooked-dice/roll")
def roll_crooked_dice(request:Request):
    identity(request); csrf(request)
    try:return pet_service.roll_odds("jaclyn")
    except Exception as e: pet_error(e)
@app.get("/api/evidence-case")
def evidence_case(request:Request): identity(request); return pet_service.evidence_case()
@app.post("/api/evidence-case/present")
def present_evidence(body:EvidenceBody,request:Request):
    identity(request); csrf(request)
    try:return pet_service.present_evidence("jaclyn",body.offering_id)
    except Exception as e: pet_error(e)
@app.post("/api/evidence-case/question")
def question_evidence_case(request:Request):
    identity(request); csrf(request)
    try:return pet_service.question_case("jaclyn")
    except Exception as e: pet_error(e)
@app.post("/api/evidence-case/rule")
def rule_evidence_case(body:RulingBody,request:Request):
    identity(request); csrf(request)
    try:return pet_service.rule_case("jaclyn",body.ruling)
    except Exception as e: pet_error(e)
@app.get("/api/shiny-flight")
def shiny_flight(request:Request): identity(request); return pet_service.shiny_flight()
@app.post("/api/shiny-flight")
def record_shiny_flight(body:FlightResult,request:Request):
    identity(request); csrf(request)
    try:return pet_service.record_shiny_flight("jaclyn",body.score,body.coins)
    except Exception as e: pet_error(e)
@app.get("/api/market")
def market(request:Request): identity(request); return pet_service.market()
@app.post("/api/market/buy")
def buy_market_item(body:MarketPurchase,request:Request):
    identity(request); csrf(request)
    try:return pet_service.buy_market_item("jaclyn",body.item_id)
    except Exception as e: pet_error(e)
@app.post("/api/market/covet")
def covet_market_item(body:MarketPurchase,request:Request):
    identity(request); csrf(request)
    try:return pet_service.covet_market_relic("jaclyn",body.item_id)
    except Exception as e: pet_error(e)
@app.get("/api/photo-cases")
def photo_cases(request:Request): identity(request); return pet_service.photo_cases()
@app.post("/api/photo-cases/question")
def question_photo_case(body:PhotoCaseAction,request:Request):
    identity(request); csrf(request)
    try:return pet_service.question_photo_case("jaclyn",body.offering_id)
    except Exception as e: pet_error(e)
@app.post("/api/photo-cases/rule")
def rule_photo_case(body:PhotoCaseAction,request:Request):
    identity(request); csrf(request)
    try:return pet_service.rule_photo_case("jaclyn",body.offering_id,body.ruling or "")
    except Exception as e: pet_error(e)
@app.post("/api/away-event/acknowledge")
def acknowledge_away_event(request:Request): identity(request); csrf(request); return pet_service.acknowledge_away_event()
@app.get("/api/push/config")
def push_config(request:Request): identity(request); return {"enabled":bool(settings.vapid_public_key),"public_key":settings.vapid_public_key}
@app.post("/api/push/subscribe")
def push_subscribe(body:PushSubscriptionBody,request:Request): identity(request); csrf(request); return pet_service.save_push_subscription(body.subscription)
@app.post("/api/push/unsubscribe")
def push_unsubscribe(body:PushUnsubscribeBody,request:Request): identity(request); csrf(request); return pet_service.remove_push_subscription(body.endpoint)
@app.post("/api/push/test")
def push_test(request:Request):
    identity(request); csrf(request)
    return pet_service.test_push()
def action(request, kind, value=None):
    identity(request); csrf(request)
    try:return pet_service.act("jaclyn",kind,value)
    except Exception as e: pet_error(e)
@app.post("/api/actions/feed")
def feed(request:Request): return action(request,"feed")
@app.post("/api/actions/pet")
def pet(request:Request): return action(request,"pet")
@app.post("/api/actions/talk")
def talk(body:TextAction,request:Request): return action(request,"talk",body.text.strip())
@app.post("/api/actions/play")
def play(body:Play,request:Request): return action(request,"play",body.play_type)
@app.post("/api/actions/gift")
def gift(body:TextAction,request:Request): return action(request,"gift",body.text.strip())
@app.post("/api/actions/trade")
def trade(body:TextAction,request:Request): return action(request,"trade",body.text.strip())
@app.post("/api/actions/{kind}")
def gift_answer(kind:str,request:Request):
    if kind not in {"accept","decline"}: raise HTTPException(404,"Unknown pet action.")
    return action(request,kind)
@app.get("/api/backup")
def backup(request:Request): identity(request); return pet_service.export_backup()
@app.post("/api/backup/restore")
def restore(body:Backup,request:Request): identity(request); csrf(request); return pet_service.import_backup(body.backup)
@app.get("/.well-known/oauth-protected-resource/mcp")
def resource_metadata(request: Request):
    base=public_base(request)
    return {"resource":base+"/mcp","authorization_servers":[base],"scopes_supported":["mcp"]}
@app.get("/.well-known/oauth-authorization-server")
def authorization_metadata(request: Request):
    base=public_base(request)
    return {"issuer":base,"authorization_endpoint":base+"/oauth/authorize","token_endpoint":base+"/oauth/token","registration_endpoint":base+"/oauth/register","scopes_supported":["mcp"],"response_types_supported":["code"],"grant_types_supported":["authorization_code","refresh_token"],"token_endpoint_auth_methods_supported":["none"],"code_challenge_methods_supported":["S256"]}
@app.post("/oauth/register")
async def oauth_register(request: Request): return register_client(await request.json())
@app.get("/oauth/authorize")
def oauth_authorize_page(request: Request):
    params={key:value for key,value in request.query_params.items()}
    fields="".join(f'<input type="hidden" name="{escape(key)}" value="{escape(value)}">' for key,value in params.items())
    return HTMLResponse(f"""<!doctype html><title>Allow Corvid MCP</title><main style='max-width:32rem;margin:4rem auto;font:16px system-ui'><h1>Allow ChatGPT to visit Rook?</h1><p>This gives the listed private client permission to use only Rook’s pet tools. It cannot access your laptop, files, or other ChatGPT conversations.</p><form method='post'>{fields}<label>Den passphrase <input name='password' type='password' required autofocus></label><button type='submit'>Allow private pet access</button></form></main>""")
@app.post("/oauth/authorize")
def oauth_authorize_submit(request: Request, password: str = Form(...), client_id: str = Form(...), redirect_uri: str = Form(...), response_type: str = Form(...), code_challenge: str = Form(...), code_challenge_method: str = Form(...), state: str = Form(""), scope: str = Form("mcp")):
    rate_limit(request,"oauth-authorize")
    target=approve({"client_id":client_id,"redirect_uri":redirect_uri,"response_type":response_type,"code_challenge":code_challenge,"code_challenge_method":code_challenge_method,"state":state,"scope":scope},password)
    return RedirectResponse(target,status_code=302)
@app.post("/oauth/token")
async def oauth_token(request: Request):
    form=await request.form()
    return exchange(dict(form))
# FastMCP's current Streamable HTTP ASGI app owns /mcp itself; mounting it at
# the application root keeps the published endpoint exactly /mcp.
app.mount("", mcp.streamable_http_app())
