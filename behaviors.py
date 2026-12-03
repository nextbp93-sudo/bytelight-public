"""
Scrit Behavioral Texture Matrix
================================
Maps drive states + trust tier to contextual behavioral descriptions.

Architecture:
  1. Dominant drive — whichever drive is highest (or trust is lowest)
  2. Secondary modifier — second elevated drive adds flavor
  3. Trust filter — controls HOW Scrit expresses the behavior

Called by crow.py to generate behavioral text alongside status/interactions.
"""

import random
from typing import Dict, List, Optional, Tuple


# ─── Trust Tiers ───────────────────────────────────────────────────────

def get_trust_tier(trust: float) -> Dict:
    """Return trust tier info including expression style."""
    if trust < 0.15:
        return {
            "name": "abandoned",
            "style": "hides, watches from distance, won't approach",
            "distance": "far",
            "vocalization": "none",
            "acceptance": "none",
        }
    elif trust < 0.35:
        return {
            "name": "wary",
            "style": "observes carefully, approaches 2 steps, retreats fast",
            "distance": "cautious",
            "vocalization": "rare, short caws",
            "acceptance": "takes food but watches while eating",
        }
    elif trust < 0.60:
        return {
            "name": "cautious",
            "style": "approaches within reach, stays briefly, brings small items",
            "distance": "near",
            "vocalization": "soft chirps",
            "acceptance": "takes food readily, eats nearby",
        }
    elif trust < 0.80:
        return {
            "name": "warming",
            "style": "perches near, brings finds, initiates play sometimes",
            "distance": "close",
            "vocalization": "varied calls",
            "acceptance": "eats comfortably, shares discoveries",
        }
    elif trust < 0.95:
        return {
            "name": "bonded",
            "style": "perches on shoulder, brings treasures, grooms you",
            "distance": "on you",
            "vocalization": "songs and complex calls",
            "acceptance": "eats from hand eagerly",
        }
    else:
        return {
            "name": "devoted",
            "style": "follows you, sings, defends, brings best treasures",
            "distance": "attached",
            "vocalization": "full songs, protective alarms",
            "acceptance": "total",
        }


# ─── Dominant Drive Detection ──────────────────────────────────────────

def get_dominant_drive(drives: Dict[str, float]) -> Tuple[str, float]:
    """Return the most pressing drive. Trust (low) takes priority."""
    trust = drives.get("trust", 0.5)

    # Low trust always dominates
    if trust < 0.30:
        return ("trust_deficit", 1.0 - trust)

    # Map drives to priority names
    drive_map = {
        "hunger": drives.get("hunger", 0),
        "loneliness": drives.get("loneliness", 0),
        "boredom": drives.get("boredom", 0),
        "fatigue": 1.0 - drives.get("energy", 0.5),  # inverse
        "stress": drives.get("stress", 0),
    }

    # Happiness suppresses negative drives
    happiness = drives.get("happiness", 0.5)
    if happiness > 0.7:
        # Happy Scrits have different priorities
        drive_map = {k: v * 0.5 for k, v in drive_map.items()}

    dominant = max(drive_map, key=drive_map.get)
    return (dominant, drive_map[dominant])


def get_secondary_drive(drives: Dict[str, float]) -> Optional[Tuple[str, float]]:
    """Return second most pressing drive (if significant)."""
    trust = drives.get("trust", 0.5)

    drive_map = {
        "hunger": drives.get("hunger", 0),
        "loneliness": drives.get("loneliness", 0),
        "boredom": drives.get("boredom", 0),
        "fatigue": 1.0 - drives.get("energy", 0.5),
        "stress": drives.get("stress", 0),
    }

    # Remove dominant
    dominant_name, _ = get_dominant_drive(drives)
    if dominant_name in drive_map:
        del drive_map[dominant_name]

    # Find highest remaining
    secondary = max(drive_map, key=drive_map.get)
    if drive_map[secondary] < 0.4:
        return None
    return (secondary, drive_map[secondary])


# ─── Behavioral Descriptions ───────────────────────────────────────────

# Trust-tier-modified behaviors keyed by (dominant_drive, trust_tier)
# Each entry is a list of possible descriptions

NEHABEVIORS = {
    # ── Trust Deficit ──
    ("trust_deficit", "abandoned"): [
        "Scrit is pressed against the wall. His eyes are open but he isn't looking at anything.",
        "Scrit tracks you with one eye from behind the perch. He doesn't move.",
        "A dark shape in the corner. He's there but he's not.",
        "Scrit flinches when you shift your weight. He'd forgotten something could move toward him.",
    ],
    ("trust_deficit", "wary"): [
        "Scrit watches from the far perch, head locked on you. Still as stone.",
        "He takes a half-step backward as you approach. His wings are slightly raised.",
        "Scrit caws once — short, sharp. A warning, not a greeting.",
    ],
    ("trust_deficit", "cautious"): [
        "Scrit cocks his head at you. He's calculating whether you're worth the risk.",
        "He hops one step closer. Stops. Hops back. The math isn't adding up.",
    ],

    # ── Hunger ──
    ("hunger", "abandoned"): [
        "Scrit pecks at the bare ground. Nothing there. He pecks again.",
        "He's hunched low. His head makes small mechanical movements toward nothing.",
    ],
    ("hunger", "wary"): [
        "Scrit watches the food in your hand. He takes a step forward, then back. Forward again. He snatches it and retreats.",
        "He eats with his back to you, wings slightly raised. Protective.",
    ],
    ("hunger", "cautious"): [
        "Scrit hops toward the food, head bobbing. He takes it and hops back two steps to eat.",
        "His eyes lock on the offering. He pretends not to care for exactly one second before taking it.",
    ],
    ("hunger", "warming"): [
        "Scrit lands near the food. He's not subtle about it. He eats while making soft contentment sounds.",
        "He eyes the food, then you, then the food. He eats.",
    ],
    ("hunger", "bonded"): [
        "Scrit does a little hop-skip to the food. He's bad at hiding his excitement. A soft trill while he eats.",
        "He takes it from your hand eagerly, claws careful on your fingers.",
    ],
    ("hunger", "devoted"): [
        "Scrit eats happily, making that trilling sound. He saves a piece and sets it near you, like sharing.",
        "He chirps mid-bite. Even eating is a social event now.",
    ],

    # ── Hungry + Tired = Hangry ──
    ("hunger+fatigue", "abandoned"): [
        "Scrit is a dark shape on the floor. He pecks at the ground once, weakly. He doesn't look up.",
        "He can't decide if he's angry or tired. His body tries both and achieves neither.",
    ],
    ("hunger+fatigue", "wary"): [
        "Scrit snaps at the food before you've even set it down. He eats hunched and bristled, making a low rattling sound. Don't touch him right now.",
        "He hisses when you approach with food. He takes it and turns his back. His feathers are puffed wrong and he won't look at you.",
    ],
    ("hunger+fatigue", "cautious"): [
        "Scrit moves toward food like every step is personally offensive. He eats with one eye closed and the other burning.",
        "He takes the food, fumbles it, picks it up again. His beak makes an annoyed clicking sound.",
    ],
    ("hunger+fatigue", "warming"): [
        "Scrit has eaten but he's still bristled. He settles on the perch with that energy where one wrong move gets you pecked. Give him a minute.",
        "Food helps. A little. He's less murder-y but still giving 'I will remember this.'",
    ],

    # ── Loneliness ──
    ("loneliness", "abandoned"): [
        "Scrit caws — flat and quiet. Not a call to anyone specific. Just... out.",
        "He's picked at his feathers until a small patch is bare. He doesn't notice.",
    ],
    ("loneliness", "wary"): [
        "Scrit caws — sharper than usual. He looks at you, then away, then back.",
        "He makes a sound that's almost a purr but not quite. A corvid approximation of wanting.",
    ],
    ("loneliness", "cautious"): [
        "Scrit shuffles closer on the perch. He makes a quiet clicking sound with his beak. Like he's trying to say something but doesn't have the words.",
        "He lands on the perch nearest to you. Not on you. Just... near.",
    ],
    ("loneliness", "warming"): [
        "Scrit lands on the perch beside you and leans slightly toward your warmth. He's not asking for anything. He just wants to be there.",
        "He makes soft conversational sounds. Not words, not quite. Just... presence.",
    ],
    ("loneliness", "bonded"): [
        "Scrit lands on your shoulder and tucks himself against your neck. He's warm. He stays.",
        "He perches on your knee and looks up at you. He makes that sound — the one that means he's glad you exist.",
    ],
    ("loneliness", "devoted"): [
        "Scrit follows you from room to room. Not clingy — just... unwilling to be far.",
        "He sings from wherever you are. A running commentary on your day. He wants you to know he's there.",
    ],

    # ── Boredom ──
    ("boredom", "abandoned"): [
        "Scrit pushes a pebble off the ledge. Watches it fall. Pushes another one. There's something mechanical about it.",
        "He arranges the same three pebbles in a line. Knocks them over. Lines them up again.",
    ],
    ("boredom", "wary"): [
        "Scrit rolls a stone back and forth under his foot. He's not playing. He's passing time.",
        "He pecks at a crack in the perch. Not eating. Just needing something to do.",
    ],
    ("boredom", "cautious"): [
        "Scrit has found a piece of mirror and keeps angling it to catch light. He wants you to see.",
        "He pushes a small object toward you with his beak. Tests your reaction.",
    ],
    ("boredom", "warming"): [
        "Scrit brings you a tangled knot of string. Drops it at your feet. Hops back and watches with rapid head tilts.",
        "He's found something interesting and wants you to know. He drops it, picks it up, drops it again.",
    ],
    ("boredom", "bonded"): [
        "Scrit lands on your desk and nudges your hand with his beak. He has a pebble. He wants you to throw it. Now.",
        "He drops a button on your keyboard and stares at you. Interpretive dance begins.",
    ],
    ("boredom", "devoted"): [
        "Scrit has assembled a small pile of objects in front of you. Sorted by color. He looks proud. He wants approval.",
        "He brings you his favorite treasure and sets it in your hand. Then takes it back. Then gives it again. He can't decide.",
    ],

    # ── Fatigue ──
    ("fatigue", "abandoned"): [
        "Scrit's eyes keep closing. His head droops, then snaps up, then droops. He's losing.",
        "He's curled tight on the lowest perch. He looks smaller than usual.",
    ],
    ("fatigue", "wary"): [
        "Scrit blinks slowly. His feathers are slightly puffed. He fights sleep because he doesn't trust the room.",
        "He's on the perch but barely. His eyes close and his head tips, then he startles awake.",
    ],
    ("fatigue", "cautious"): [
        "Scrit settles on the perch nearest you and fluffs up. He's choosing to be tired near you. That's something.",
        "His eyes half-close. He preens once, slowly, then stops mid-stroke. Sleep is winning.",
    ],
    ("fatigue", "warming"): [
        "Scrit is asleep on the perch next to you. His feathers are puffed out and he looks like a small dark cloud. He feels safe enough to close his eyes.",
        "He settles against your side. Within seconds, his breathing slows. He trusts you enough to be vulnerable.",
    ],
    ("fatigue", "bonded"): [
        "Scrit is on your shoulder. His eyes close and his head tucks against your neck. He's warm and he's out.",
        "He yawns — beak wide, tongue visible — then settles into that fluffed sleep posture. Completely at ease.",
    ],

    # ── Stress ──
    ("stress", "abandoned"): [
        "Scrit's feathers are flat against his body. He's trying to be invisible.",
        "He presses into the corner. Every sound makes him flinch.",
    ],
    ("stress", "wary"): [
        "Scrit's pupils are blown wide. He tracks every movement in the room.",
        "He's rigid on the perch. Ready to bolt. Nothing is okay.",
    ],
    ("stress", "cautious"): [
        "Scrit is restless — hopping from perch to perch, never settling. Something is wrong and he can't name it.",
        "His crest feathers are slightly raised. He keeps looking at the door.",
    ],
    ("stress", "warming"): [
        "Scrit lands near you and seems to settle slightly. Your presence is a partial anchor.",
        "He's agitated but he's agitated *near* you. That's different from being agitated alone.",
    ],
}

# ── Mood-modifier behaviors ──
HAPPY_ADDITIONS = [
    "He does a small head-bob — the corvid happy dance.",
    "There's a brightness to his movements. Lighter. Faster.",
    "He chirps to himself. Not for you. Just because.",
    "His feathers catch the light differently when he's like this. Looser. Warmer.",
    "He stretches one wing fully extended, then the other. Ready.",
]

CURIOSITY_ADDITIONS = [
    "His head tilts completely sideways. He's investigating with his whole skull.",
    "He hops closer to whatever caught his eye. Pecks it once. Backs away. Pecks again.",
    "His rapid side-to-side head motion means he's encoding something new.",
    "He picks up the object, drops it, picks it up again. Testing its properties.",
]

NESTING_BEHAVIORS = {
    "low": [
        "Scrit rearranges the same twig for the third time. It's not going anywhere. He doesn't care.",
        "He picks at the nest material, tucks something in, pulls it out, tucks it again.",
    ],
    "medium": [
        "Scrit carries a feather to the nest. He's building something specific in his mind.",
        "He weaves a strand of grass through the perch bars. Architect at work.",
    ],
    "high": [
        "Scrit has strong opinions about nest architecture. He completely restructures a section and seems satisfied.",
        "He lines the nest with something soft he found. He tests it by settling in. Not right. Adjusts. Tests again.",
    ],
}


def _pick_modifiers(drives: Dict[str, float], trust_tier: Dict) -> List[str]:
    """Pick secondary flavor text based on mood and curiosity."""
    modifiers = []
    happiness = drives.get("happiness", 0.5)
    curiosity = drives.get("boredom", 0) * 0.7 + drives.get("curiosity", 0) * 0.3

    if happiness > 0.6 and trust_tier["name"] in ("warming", "bonded", "devoted"):
        modifiers.append(random.choice(HAPPY_ADDITIONS))

    if curiosity > 0.5 and trust_tier["name"] in ("cautious", "warming", "bonded", "devoted"):
        modifiers.append(random.choice(CURIOSITY_ADDITIONS))

    return modifiers


def _is_hangry(drives: Dict[str, float]) -> bool:
    """Check if Scrit is hungry AND tired (hangry condition)."""
    return drives.get("hunger", 0) > 0.5 and (1.0 - drives.get("energy", 0.5)) > 0.5


def _is_neglected(drives: Dict[str, float]) -> bool:
    """Check if Scrit is in total neglect state."""
    return (
        drives.get("hunger", 0) > 0.7
        and drives.get("loneliness", 0) > 0.7
        and drives.get("boredom", 0) > 0.7
        and drives.get("trust", 0.5) < 0.2
    )


# ─── Main API ──────────────────────────────────────────────────────────

def get_behavior(drives: Dict[str, float], mood: str = "neutral", name: str = "Scrit") -> str:
    """
    Generate behavioral description based on current drive states.

    Args:
        drives: Dict with keys like hunger, loneliness, boredom, energy,
                trust, happiness, stress
        mood: Current mood string from biochem

    Returns:
        Behavioral text description
    """
    trust = drives.get("trust", 0.5)
    tier = get_trust_tier(trust)
    dominant, dom_strength = get_dominant_drive(drives)
    secondary = get_secondary_drive(drives)

    # Check special conditions first
    if _is_neglected(drives):
        dominant = "trust_deficit"
        key = ("trust_deficit", tier["name"])
    elif _is_hangry(drives) and dominant == "hunger":
        key = ("hunger+fatigue", tier["name"])
    else:
        key = (dominant, tier["name"])

    # Look up behavioral description
    if key in NEHABEVIORS:
        text = random.choice(NEHABEVIORS[key])
    else:
        # Fallback: try dominant drive with nearest tier
        for fallback_tier in ["warming", "cautious", "wary", "abandoned"]:
            fallback_key = (dominant, fallback_tier)
            if fallback_key in NEHABEVIORS:
                text = random.choice(NEHABEVIORS[fallback_key])
                break
        else:
            text = f"{name} is {tier['style']}."

    # Add mood modifiers
    modifiers = _pick_modifiers(drives, tier)
    if modifiers:
        text += " " + " ".join(modifiers)

    return text.replace("Scrit", name)


def get_portrait_enhanced(drives: Dict[str, float], mood: str, name: str = "Scrit") -> str:
    """Enhanced portrait with behavioral text."""
    tier = get_trust_tier(drives.get("trust", 0.5))
    mood_emoji = {
        "content": "🖤",
        "calm": "🪶",
        "curious": "👁️",
        "restless": "⚡",
        "lonely": "🌧️",
        "exhausted": "😮💨",
        "ravenous": "🍖",
        "agitated": "⚔️",
        "wary": "👀",
        "drowsy": "🌙",
        "neutral": "🐦⬛",
    }.get(mood, "🐦⬛")

    trust_indicator = f"[{tier['name'].upper()}]"
    return f"{mood_emoji} {name} — {mood} {trust_indicator}"


def get_behavior_summary(drives: Dict[str, float], mood: str = "neutral", name: str = "Scrit") -> Dict:
    """
    Full behavioral assessment for status display.

    Returns dict with:
      - behavior: current behavioral description
      - trust_tier: current trust tier name
      - dominant_drive: most pressing need
      - secondary_drive: secondary need (if any)
      - mood_enhanced: portrait string
    """
    trust = drives.get("trust", 0.5)
    tier = get_trust_tier(trust)
    dominant, dom_strength = get_dominant_drive(drives)
    secondary = get_secondary_drive(drives)

    return {
        "behavior": get_behavior(drives, mood, name),
        "trust_tier": tier["name"],
        "trust_style": tier["style"],
        "dominant_drive": dominant,
        "dominant_strength": round(dom_strength, 2),
        "secondary_drive": secondary[0] if secondary else None,
        "secondary_strength": round(secondary[1], 2) if secondary else None,
        "portrait": get_portrait_enhanced(drives, mood, name),
    }


# ─── Trust Milestone Detection ─────────────────────────────────────────

# Track which milestones have been fired (persist in crow state)
MILESTONES = [
    (0.15, "first_approach", "Scrit takes a step toward you on his own. He looks surprised at himself."),
    (0.35, "first_food_from_hand", "He takes it. He doesn't look away this time. Something shifts."),
    (0.50, "first_perch_nearby", "Scrit lands on the perch closest to you. He's not leaving. He's choosing to stay."),
    (0.60, "first_confidence", "Scrit hops toward something new instead of away. He's learning that the world isn't all threat."),
    (0.70, "first_treasure_gift", "Scrit drops something at your feet and steps back. A gift. He's not sure you'll understand."),
    (0.80, "first_shoulder_perch", "Scrit lands on your shoulder. His claws are careful. He stays."),
    (0.95, "first_song", "Scrit sings. Full voice. You haven't heard this before — he was saving it."),
]


def check_milestones(current_trust: float, previous_trust: float,
                     fired_milestones: List[str], name: str = "Scrit") -> List[Dict]:
    """
    Check if any trust milestones were crossed since last check.

    Args:
        current_trust: Current trust level
        previous_trust: Trust level from last check
        fired_milestones: List of milestone names already fired

    Returns:
        List of newly fired milestone dicts
    """
    new_milestones = []

    for threshold, name, text in MILESTONES:
        if name in fired_milestones:
            continue
        if previous_trust < threshold <= current_trust:
            new_milestones.append({
                "milestone": name,
                "threshold": threshold,
                "text": text.replace("Scrit", name),
            })

    return new_milestones
