"""The Den's small, no-maintenance collection of gifted eggs and hatchlings."""
from __future__ import annotations

import base64
import binascii
import secrets
from datetime import datetime, timezone


HATCH_DAYS = (5, 7, 9, 11, 13)
HATCHLINGS = {
    "foxfire_snail": {
        "name": "Foxfire Snail",
        "mark": "✦",
        "description": "A velvet-dark snail whose trail glows teal for exactly seven minutes. It refuses to explain the eighth.",
        "rook_says": "Rook has appointed it Keeper of Slow Secrets and immediately tried to race it.",
    },
    "thimble_wyvern": {
        "name": "Thimble Wyvern",
        "mark": "♜",
        "description": "A dragon small enough to sleep in a sewing thimble. Its hoard consists entirely of lost punctuation.",
        "rook_says": "Rook demands an inventory of the hoard and will not accept the comma as payment.",
    },
    "mooncap_toad": {
        "name": "Mooncap Toad",
        "mark": "☾",
        "description": "A solemn little toad with a pale mushroom crown. It croaks only at questions nobody meant to ask.",
        "rook_says": "Rook has asked it whether the fox is guilty. The toad declined to prejudice the case.",
    },
    "inkmoth": {
        "name": "Ink-Moth Archivist",
        "mark": "❖",
        "description": "A midnight moth with wing markings like tiny handwritten notes. It files dreams under improbable headings.",
        "rook_says": "Rook objects to the filing system but has submitted three dreams for review.",
    },
    "stormling": {
        "name": "Pocket Stormling",
        "mark": "✶",
        "description": "A fist-sized cloud creature with bright eyes and very local weather. It rains only when complimented.",
        "rook_says": "Rook is making compliments in a deliberately insulting tone to test the rules.",
    },
    "glass_ferret": {
        "name": "Looking-Glass Ferret",
        "mark": "◇",
        "description": "A silver ferret that can curl up inside a reflection. Its real feet leave tiny star-shaped prints.",
        "rook_says": "Rook has counted all four feet twice. He remains suspicious of mirrors.",
    },
    "candle_gryphon": {
        "name": "Candlewick Gryphon",
        "mark": "♧",
        "description": "A palm-sized gryphon with a lion's courage and a sparrow's appetite for crumbs. Its feathers glow like embers.",
        "rook_says": "Rook insists the gryphon is a rival sovereign. The gryphon has fallen asleep in his bowl.",
    },
    "salt_starling": {
        "name": "Salt-Star Starling",
        "mark": "✧",
        "description": "A small dark bird dusted with white constellations. It repeats overheard promises, but only the kind ones.",
        "rook_says": "Rook says this is an outrageous breach of privacy, then moves closer to listen.",
    },
}


def choose_hatchling():
    """Choose once, on placement; neither client refreshes nor timing can reroll it."""
    return secrets.choice(HATCH_DAYS), secrets.choice(tuple(HATCHLINGS))


def validate_egg_image(image_data: str):
    """Accept a small real WebP/JPEG image, never SVG or arbitrary data URIs."""
    if not isinstance(image_data, str) or len(image_data) > 600_000:
        raise ValueError("Keep the egg photograph under 450 KB after preparing it.")
    prefix, separator, payload = image_data.partition(",")
    if separator != "," or prefix not in {"data:image/webp;base64", "data:image/jpeg;base64"}:
        raise ValueError("Choose a small WebP or JPEG photograph of the egg.")
    try:
        raw = base64.b64decode(payload, validate=True)
    except (binascii.Error, ValueError):
        raise ValueError("The egg photograph could not be read.") from None
    if not 100 <= len(raw) <= 450_000:
        raise ValueError("Keep the egg photograph under 450 KB after preparing it.")
    if prefix.endswith("webp;base64") and not (raw[:4] == b"RIFF" and raw[8:12] == b"WEBP"):
        raise ValueError("That was not a WebP photograph.")
    if prefix.endswith("jpeg;base64") and not raw.startswith(b"\xff\xd8\xff"):
        raise ValueError("That was not a JPEG photograph.")


def egg_view(egg, now: datetime | None = None):
    now = now or datetime.now(timezone.utc)
    hatch_at = egg.hatch_at.replace(tzinfo=timezone.utc) if egg.hatch_at.tzinfo is None else egg.hatch_at
    placed_at = egg.placed_at.replace(tzinfo=timezone.utc) if egg.placed_at.tzinfo is None else egg.placed_at
    hatched_at = egg.hatched_at.replace(tzinfo=timezone.utc) if egg.hatched_at and egg.hatched_at.tzinfo is None else egg.hatched_at
    due = now >= hatch_at
    total = max((hatch_at - placed_at).total_seconds(), 1)
    progress = min(1.0, max(0.0, (now - placed_at).total_seconds() / total))
    stage = "hatched" if hatched_at else "ready" if due else "cracking" if progress >= 0.8 else "stirring" if progress >= 0.45 else "warming"
    creature = HATCHLINGS[egg.creature_key] if hatched_at else None
    return {
        "id": egg.id,
        "gift_from": egg.gift_from,
        "note": egg.note,
        "image_data": egg.image_data,
        "placed_at": placed_at.isoformat(),
        "hatch_at": hatch_at.isoformat() if due else None,
        "hatched_at": hatched_at.isoformat() if hatched_at else None,
        "stage": stage,
        "progress": round(progress, 3),
        "creature": creature,
    }
