"""Minimal private OAuth 2.1 authorization server for the MCP resource.

It uses authorization code + PKCE and dynamic client registration. Tokens are
opaque, hashed before storage, short lived, and never written to the audit log.
"""
from __future__ import annotations
import base64
import hashlib
import secrets
from datetime import timedelta
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse
from fastapi import HTTPException
from .config import settings, verify_owner_passphrase
from .storage import OAuthClient, OAuthCode, OAuthToken, Session, utcnow

def _hash(value: str) -> str: return hashlib.sha256(value.encode()).hexdigest()
def _random() -> str: return secrets.token_urlsafe(48)
def _valid_redirect(uri: str) -> bool:
    parsed=urlparse(uri)
    return parsed.scheme == "https" or (parsed.scheme == "http" and parsed.hostname in {"127.0.0.1","localhost","::1"})
def _utc(value): return value if value.tzinfo else value.replace(tzinfo=utcnow().tzinfo)
def register_client(metadata: dict) -> dict:
    uris=metadata.get("redirect_uris", [])
    if not isinstance(uris,list) or not uris or not all(isinstance(x,str) and _valid_redirect(x) for x in uris):
        raise HTTPException(400,"redirect_uris must be HTTPS addresses (localhost is allowed for development).")
    requested=set(str(metadata.get("scope","mcp")).split())
    if not requested.issubset({"mcp"}): raise HTTPException(400,"Only the mcp scope is available.")
    client_id="corvid_"+secrets.token_urlsafe(24)
    session=Session(); session.add(OAuthClient(client_id=client_id,redirect_uris=uris,scopes="mcp",created_at=utcnow())); session.commit(); session.close()
    return {"client_id":client_id,"redirect_uris":uris,"token_endpoint_auth_method":"none","grant_types":["authorization_code","refresh_token"],"response_types":["code"]}
def approve(params: dict, password: str) -> str:
    client_id=params.get("client_id",""); redirect_uri=params.get("redirect_uri","")
    if params.get("response_type")!="code" or params.get("code_challenge_method")!="S256" or not params.get("code_challenge"):
        raise HTTPException(400,"This private MCP requires authorization code flow with PKCE (S256).")
    if not verify_owner_passphrase(password): raise HTTPException(401,"That passphrase did not unlock the Den.")
    session=Session(); client=session.get(OAuthClient,client_id)
    if not client or redirect_uri not in client.redirect_uris: session.close(); raise HTTPException(400,"That MCP client or return address is not approved.")
    code=_random(); scope="mcp"; session.add(OAuthCode(code_hash=_hash(code),client_id=client_id,redirect_uri=redirect_uri,code_challenge=params["code_challenge"],scopes=scope,expires_at=utcnow()+timedelta(minutes=5),used=False)); session.commit(); session.close()
    parsed=urlparse(redirect_uri); query=dict(parse_qsl(parsed.query)); query["code"]=code
    if params.get("state"): query["state"]=params["state"]
    return urlunparse(parsed._replace(query=urlencode(query)))
def _issue(session, client_id: str, scopes: str) -> dict:
    access=_random(); refresh=_random(); now=utcnow()
    access_seconds=settings.oauth_access_hours*3600
    session.add(OAuthToken(token_hash=_hash(access),token_type="access",client_id=client_id,scopes=scopes,expires_at=now+timedelta(hours=settings.oauth_access_hours),revoked=False))
    session.add(OAuthToken(token_hash=_hash(refresh),token_type="refresh",client_id=client_id,scopes=scopes,expires_at=now+timedelta(days=settings.oauth_refresh_days),revoked=False))
    return {"access_token":access,"token_type":"Bearer","expires_in":access_seconds,"refresh_token":refresh,"scope":scopes}
def extend_refresh_tokens() -> None:
    """Keep already-authorized private clients signed in across the old 30-day boundary."""
    session=Session(); renewed_until=utcnow()+timedelta(days=settings.oauth_refresh_days)
    try:
        records=session.query(OAuthToken).filter(OAuthToken.token_type=="refresh",OAuthToken.revoked.is_(False)).all()
        for record in records:
            if _utc(record.expires_at)<renewed_until: record.expires_at=renewed_until
        session.commit()
    finally:
        session.close()
def exchange(form: dict) -> dict:
    client_id=form.get("client_id",""); grant=form.get("grant_type")
    session=Session()
    if grant=="authorization_code":
        code=session.get(OAuthCode,_hash(form.get("code","")))
        verifier=form.get("code_verifier",""); challenge=base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip("=")
        if not code or code.used or _utc(code.expires_at)<utcnow() or code.client_id!=client_id or code.redirect_uri!=form.get("redirect_uri") or not secrets.compare_digest(challenge,code.code_challenge):
            session.close(); raise HTTPException(400,"The authorization code is invalid, expired, or does not match this client.")
        code.used=True; result=_issue(session,client_id,code.scopes)
    elif grant=="refresh_token":
        refresh=session.get(OAuthToken,_hash(form.get("refresh_token","")))
        if not refresh or refresh.token_type!="refresh" or refresh.revoked or _utc(refresh.expires_at)<utcnow() or refresh.client_id!=client_id:
            session.close(); raise HTTPException(400,"The refresh token is invalid or expired.")
        refresh.revoked=True; result=_issue(session,client_id,refresh.scopes)
    else:
        session.close(); raise HTTPException(400,"Use authorization_code or refresh_token.")
    session.commit(); session.close(); return result
def verify_access_token(raw: str) -> dict | None:
    session=Session(); record=session.get(OAuthToken,_hash(raw)); session.close()
    if not record or record.token_type!="access" or record.revoked or _utc(record.expires_at)<utcnow(): return None
    return {"sub":"owner","scope":record.scopes,"client_id":record.client_id}
