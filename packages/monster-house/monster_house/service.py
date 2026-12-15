from __future__ import annotations

import random
import re
from dataclasses import dataclass

from sqlalchemy import select

from .config import settings
from .storage import Activity, CreatureProfile, CreatureState, Session, Treasure, session_scope, utcnow

TEMPERAMENTS = {"mischievous", "cuddly", "curious", "shy", "wild"}
DEFAULT_MODULES = ["care", "treasures", "history", "tug", "crooked_dice"]
DEFAULT_CHEMISTRY = {
    "hunger": 18,
    "energy": 74,
    "comfort": 68,
    "curiosity": 82,
    "mischief": 77,
}
MEEPERS_ROOM = {
    "name": "Opal Grotto",
    "accent": "#d9a7ff",
    "glow": "#ff91d7",
    "ink": "#fff7ff",
    "surface": "#25192f",
}


@dataclass(frozen=True)
class ActionResult:
    message: str
    state: dict


def slugify(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return slug[:32] or "little-monster"


def serialize_profile(profile: CreatureProfile) -> dict:
    return {
        "id": profile.id,
        "name": profile.name,
        "kind": profile.kind,
        "temperament": profile.temperament,
        "keeper_names": profile.keeper_names or [],
        "room": profile.room or {},
        "modules": profile.modules or [],
    }


def serialize_state(state: CreatureState) -> dict:
    return {
        "chemistry": state.chemistry or {},
        "mood": state.mood,
        "bond": state.bond,
        "last_interaction_at": state.last_interaction_at.isoformat(),
    }


def seed_first_home() -> None:
    if not settings.seed_meepers:
        return
    with session_scope() as session:
        if session.get(CreatureProfile, "meepers"):
            return
        now = utcnow()
        session.add(
            CreatureProfile(
                id="meepers",
                name="Meepers",
                kind="tooth_cloud",
                temperament="mischievous",
                keeper_names=["Jaclyn", "Ash"],
                room=MEEPERS_ROOM,
                modules=DEFAULT_MODULES,
                created_at=now,
                updated_at=now,
            )
        )
        session.add(
            CreatureState(
                profile_id="meepers",
                chemistry=DEFAULT_CHEMISTRY,
                mood="mischievous",
                bond=1,
                last_interaction_at=now,
                updated_at=now,
            )
        )
        session.add(Activity(profile_id="meepers", action="arrival", summary="Meepers claimed the Opal Grotto.", occurred_at=now))


def list_profiles() -> list[dict]:
    with Session() as session:
        rows = session.scalars(select(CreatureProfile).order_by(CreatureProfile.created_at)).all()
        return [serialize_profile(row) for row in rows]


def profile_snapshot(profile_id: str) -> dict:
    with Session() as session:
        profile = session.get(CreatureProfile, profile_id)
        state = session.get(CreatureState, profile_id)
        if not profile or not state:
            raise KeyError("That monster does not live here.")
        treasures = session.scalars(
            select(Treasure).where(Treasure.profile_id == profile_id).order_by(Treasure.id.desc()).limit(12)
        ).all()
        activity = session.scalars(
            select(Activity).where(Activity.profile_id == profile_id).order_by(Activity.id.desc()).limit(20)
        ).all()
        return {
            "profile": serialize_profile(profile),
            "state": serialize_state(state),
            "treasures": [{"id": row.id, "name": row.name, "note": row.note} for row in treasures],
            "activity": [
                {"action": row.action, "summary": row.summary, "occurred_at": row.occurred_at.isoformat()}
                for row in activity
            ],
        }


def create_profile(name: str, keeper_names: list[str], temperament: str, kind: str = "custom_monster") -> dict:
    if temperament not in TEMPERAMENTS:
        raise ValueError("Unknown temperament.")
    base = slugify(name)
    now = utcnow()
    with session_scope() as session:
        profile_id = base
        suffix = 2
        while session.get(CreatureProfile, profile_id):
            profile_id = f"{base[:28]}-{suffix}"
            suffix += 1
        room = {"name": f"{name}'s Room", "accent": "#b998e8", "glow": "#72d9cf", "ink": "#fffaff", "surface": "#201a2a"}
        profile = CreatureProfile(
            id=profile_id,
            name=name.strip(),
            kind=kind,
            temperament=temperament,
            keeper_names=keeper_names,
            room=room,
            modules=DEFAULT_MODULES,
            created_at=now,
            updated_at=now,
        )
        session.add(profile)
        session.add(
            CreatureState(
                profile_id=profile_id,
                chemistry=DEFAULT_CHEMISTRY,
                mood="curious",
                bond=0,
                last_interaction_at=now,
                updated_at=now,
            )
        )
        session.add(Activity(profile_id=profile_id, action="arrival", summary=f"{name} found their room.", occurred_at=now))
        return serialize_profile(profile)


def act(profile_id: str, action: str, text: str = "") -> ActionResult:
    messages = {
        "feed": ["{name} accepts the snack with grave ceremonial focus.", "{name} eats, then checks for a second course."],
        "cuddle": ["{name} folds close in a warm, improbable heap.", "{name} presses against you and makes a tiny satisfied noise."],
        "play": ["{name} launches into play with no respect for furniture.", "{name} pounces. The game has apparently begun."],
        "talk": ["{name} listens with their whole strange little face.", "{name} answers in a sound no field guide has spelled correctly."],
    }
    if action not in messages:
        raise ValueError("Unknown interaction.")
    with session_scope() as session:
        profile = session.get(CreatureProfile, profile_id)
        state = session.get(CreatureState, profile_id)
        if not profile or not state:
            raise KeyError("That monster does not live here.")
        chemistry = dict(state.chemistry or DEFAULT_CHEMISTRY)
        if action == "feed":
            chemistry["hunger"] = max(0, chemistry.get("hunger", 20) - 22)
            chemistry["comfort"] = min(100, chemistry.get("comfort", 50) + 4)
            state.mood = "content"
        elif action == "cuddle":
            chemistry["comfort"] = min(100, chemistry.get("comfort", 50) + 15)
            state.bond += 1
            state.mood = "soft"
        elif action == "play":
            chemistry["energy"] = max(0, chemistry.get("energy", 60) - 9)
            chemistry["mischief"] = min(100, chemistry.get("mischief", 50) + 8)
            state.mood = "mischievous"
        else:
            chemistry["curiosity"] = min(100, chemistry.get("curiosity", 50) + 3)
            state.mood = "listening"
        state.chemistry = chemistry
        state.last_interaction_at = state.updated_at = utcnow()
        message = random.choice(messages[action]).format(name=profile.name)
        if text:
            message += f' They keep “{text.strip()}” in mind.'
        session.add(Activity(profile_id=profile_id, action=action, summary=message, occurred_at=utcnow()))
        return ActionResult(message=message, state=serialize_state(state))


def add_treasure(profile_id: str, name: str, note: str = "") -> dict:
    with session_scope() as session:
        profile = session.get(CreatureProfile, profile_id)
        if not profile:
            raise KeyError("That monster does not live here.")
        row = Treasure(profile_id=profile_id, name=name.strip(), note=note.strip(), created_at=utcnow())
        session.add(row)
        session.flush()
        session.add(Activity(profile_id=profile_id, action="treasure", summary=f"{profile.name} kept {name}.", occurred_at=utcnow()))
        return {"id": row.id, "name": row.name, "note": row.note}



# ---------------------------------------------------------------------------
# Shared games. Mechanics borrowed from Rook's Den; every word of commentary is
# generic and spoken in the resident's own name. Players are the resident's
# keepers, identified by lowercase slug of their names.
# ---------------------------------------------------------------------------

TUG_GOAL = 5


def keeper_slug(name: str) -> str:
    return slugify(name)


def _players(profile: CreatureProfile) -> list[dict]:
    names = (profile.keeper_names or [])[:2]
    return [{"id": keeper_slug(n), "name": n} for n in names]


def _player_name(profile: CreatureProfile, player_id: str) -> str:
    for p in _players(profile):
        if p["id"] == player_id:
            return p["name"]
    raise ValueError("Only this monster's people may play.")


def _game_row(session, profile_id: str, game: str, default: dict):
    from .storage import GameState

    row = session.scalars(
        select(GameState).where(GameState.profile_id == profile_id, GameState.game == game)
    ).one_or_none()
    if not row:
        row = GameState(profile_id=profile_id, game=game, state=dict(default), updated_at=utcnow())
        session.add(row)
        session.flush()
    return row


def _require_profile(session, profile_id: str, module: str) -> CreatureProfile:
    profile = session.get(CreatureProfile, profile_id)
    if not profile:
        raise KeyError("That monster does not live here.")
    if module not in (profile.modules or []):
        raise ValueError(f"{profile.name} doesn't keep that game.")
    if len(_players(profile)) < 2:
        raise ValueError(f"{profile.name} needs two people for this game.")
    return profile


def _tug_default(players: list[dict]) -> dict:
    return {"position": 0, "round": 1, "wins": {p["id"]: 0 for p in players}}


def _tug_view(profile: CreatureProfile, state: dict) -> dict:
    players = _players(profile)
    return {
        "players": players,
        "position": int(state.get("position", 0)),
        "round": int(state.get("round", 1)),
        "wins": {p["id"]: int(state.get("wins", {}).get(p["id"], 0)) for p in players},
        "goal": TUG_GOAL,
    }


def tug_state(profile_id: str) -> dict:
    with session_scope() as session:
        profile = _require_profile(session, profile_id, "tug")
        row = _game_row(session, profile_id, "tug", _tug_default(_players(profile)))
        return _tug_view(profile, row.state)


def pull_tug(profile_id: str, player_id: str) -> dict:
    with session_scope() as session:
        profile = _require_profile(session, profile_id, "tug")
        name = _player_name(profile, player_id)
        players = _players(profile)
        row = _game_row(session, profile_id, "tug", _tug_default(players))
        state = dict(row.state)
        state["wins"] = dict(state.get("wins", {}))
        # Negative is toward the first keeper, positive toward the second.
        state["position"] = int(state.get("position", 0)) + (-1 if player_id == players[0]["id"] else 1)
        winner = None
        if abs(state["position"]) >= TUG_GOAL:
            winner = player_id
            state["wins"][player_id] = int(state["wins"].get(player_id, 0)) + 1
            state["round"] = int(state.get("round", 1)) + 1
            state["position"] = 0
            message = random.choice([
                f"{name} wins the round. {profile.name} is suddenly very interested in congratulating the winner.",
                f"{name} hauls the knot home. {profile.name} declares this was obviously the plan all along.",
            ])
            session.add(Activity(profile_id=profile_id, action="tug_victory", summary=message, occurred_at=utcnow()))
        else:
            message = random.choice([
                f"{name} pulls the knot one mark closer. {profile.name} is watching with deeply suspicious neutrality.",
                f"{name} heaves. {profile.name} makes a noise that might be cheering and might be commentary.",
                f"{name} gains ground. {profile.name} wobbles closer to the rope to supervise.",
            ])
        row.state = state
        row.updated_at = utcnow()
        return {"message": message, "winner": winner, "tug": _tug_view(profile, state)}


def _dice_default() -> dict:
    return {"round": 1, "status": "idle", "history": [], "wins": {}, "pushes": 0}


def _dice_view(profile: CreatureProfile, state: dict) -> dict:
    players = _players(profile)
    status = state.get("status", "idle")
    next_round = int(state.get("round", 1))
    return {
        "players": players,
        "round": max(1, next_round - 1) if status == "resolved" else next_round,
        "status": status,
        "opener": state.get("opener"),
        "opener_side": state.get("opener_side"),
        "accepted_by": state.get("accepted_by"),
        "stake": state.get("stake", ""),
        "dice": state.get("dice"),
        "total": state.get("total"),
        "winner": state.get("winner"),
        "message": state.get("message"),
        "wins": {p["id"]: int(state.get("wins", {}).get(p["id"], 0)) for p in players},
        "pushes": int(state.get("pushes", 0)),
        "history": state.get("history", []),
    }


def dice_state(profile_id: str) -> dict:
    with session_scope() as session:
        profile = _require_profile(session, profile_id, "crooked_dice")
        return _dice_view(profile, _game_row(session, profile_id, "crooked_dice", _dice_default()).state)


def open_dice(profile_id: str, player_id: str, side: str, stake: str = "") -> dict:
    side = side.casefold()
    stake = stake.strip()
    if side not in {"over", "under"}:
        raise ValueError("Choose over or under seven.")
    if len(stake) > 100:
        raise ValueError("Keep the stake under 100 characters.")
    with session_scope() as session:
        profile = _require_profile(session, profile_id, "crooked_dice")
        name = _player_name(profile, player_id)
        row = _game_row(session, profile_id, "crooked_dice", _dice_default())
        state = dict(row.state)
        if state.get("status") in {"open", "ready"}:
            raise ValueError("A Crooked Dice round is already waiting.")
        stake_line = f"The stake: {stake}" if stake else "Pride is considered sufficient collateral."
        state.update({
            "status": "open", "opener": player_id, "opener_side": side, "accepted_by": None, "stake": stake,
            "dice": None, "total": None, "winner": None,
            "message": f"{name} takes {side} seven. {stake_line}",
        })
        row.state = state
        row.updated_at = utcnow()
        session.add(Activity(profile_id=profile_id, action="dice_opened", summary=state["message"], occurred_at=utcnow()))
        return {"message": state["message"], "dice": _dice_view(profile, state)}


def accept_dice(profile_id: str, player_id: str) -> dict:
    with session_scope() as session:
        profile = _require_profile(session, profile_id, "crooked_dice")
        name = _player_name(profile, player_id)
        row = _game_row(session, profile_id, "crooked_dice", _dice_default())
        state = dict(row.state)
        if state.get("status") != "open":
            raise ValueError("No open Crooked Dice wager is waiting.")
        if player_id == state.get("opener"):
            raise ValueError("The other player must accept this wager.")
        other_side = "under" if state["opener_side"] == "over" else "over"
        state.update({
            "status": "ready", "accepted_by": player_id,
            "message": f"{name} accepts {other_side} seven. {profile.name} has both dice and an unreliable expression.",
        })
        row.state = state
        row.updated_at = utcnow()
        session.add(Activity(profile_id=profile_id, action="dice_accepted", summary=state["message"], occurred_at=utcnow()))
        return {"message": state["message"], "dice": _dice_view(profile, state)}


def roll_dice(profile_id: str, player_id: str) -> dict:
    import secrets

    with session_scope() as session:
        profile = _require_profile(session, profile_id, "crooked_dice")
        _player_name(profile, player_id)
        row = _game_row(session, profile_id, "crooked_dice", _dice_default())
        state = dict(row.state)
        if state.get("status") != "ready":
            raise ValueError(f"Both sides must be locked before {profile.name} rolls.")
        if player_id not in {state.get("opener"), state.get("accepted_by")}:
            raise ValueError("Only this round's players may call the roll.")
        dice = [secrets.randbelow(6) + 1, secrets.randbelow(6) + 1]
        total = sum(dice)
        winner = None
        wins = dict(state.get("wins", {}))
        if total == 7:
            state["pushes"] = int(state.get("pushes", 0)) + 1
            message = f"{profile.name} rolls {dice[0]} and {dice[1]}: seven exactly. Push. {profile.name} keeps the moral victory."
        else:
            winning_side = "over" if total > 7 else "under"
            winner = state["opener"] if state["opener_side"] == winning_side else state["accepted_by"]
            wins[winner] = int(wins.get(winner, 0)) + 1
            message = f"{profile.name} rolls {dice[0]} and {dice[1]}: {total}, {winning_side} seven. {_player_name(profile, winner)} wins."
        entry = {
            "round": int(state.get("round", 1)), "opener": state["opener"], "opener_side": state["opener_side"],
            "stake": state.get("stake", ""), "dice": dice, "total": total, "winner": winner, "message": message,
        }
        state.update({
            "status": "resolved", "dice": dice, "total": total, "winner": winner, "message": message, "wins": wins,
            "history": [entry, *state.get("history", [])][:12], "round": int(state.get("round", 1)) + 1,
        })
        row.state = state
        row.updated_at = utcnow()
        session.add(Activity(profile_id=profile_id, action="dice_rolled", summary=message, occurred_at=utcnow()))
        return {"message": message, "dice": _dice_view(profile, state)}


ROOM_KEYS = {"name", "accent", "glow", "ink", "surface", "habitat", "see_through", "color_mode"}
# Habitats (2026-12-14): three painted starter rooms, her own uploaded one, or none.
HABITATS = {"opal-grotto", "candlelit-burrow", "starlit-meadow", "custom", "none"}
HEX = re.compile(r"^#[0-9a-fA-F]{6}$")


def update_room(profile_id: str, changes: dict) -> dict:
    with session_scope() as session:
        profile = session.get(CreatureProfile, profile_id)
        if not profile:
            raise KeyError("That monster does not live here.")
        room = dict(profile.room or {})
        for key, value in changes.items():
            if key not in ROOM_KEYS or value is None:
                continue
            if key == "see_through":
                if not isinstance(value, int) or not 0 <= value <= 100:
                    raise ValueError("See-through is 0–100.")
                room[key] = value
                continue
            value = str(value).strip()
            if key == "habitat":
                if value not in HABITATS:
                    raise ValueError("Unknown habitat.")
            elif key == "color_mode":
                if value not in {"habitat", "mine"}:
                    raise ValueError("Colors match the habitat or are your own.")
            elif key == "name":
                if not 1 <= len(value) <= 40 or "<" in value or ">" in value:
                    raise ValueError("Room names are 1–40 characters.")
            elif not HEX.match(value):
                raise ValueError("Colors must look like #a1b2c3.")
            room[key] = value
        profile.room = room
        profile.updated_at = utcnow()
        return serialize_profile(profile)
