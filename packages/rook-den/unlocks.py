"""
Scrit Personality Unlocks
==========================
As Scrit's chemistry evolves, new interactions and behaviors become available.
Unlocks persist once earned — even if chemistry dips, the capability stays.

Architecture:
  - Each unlock has: name, description, threshold conditions, flavor text
  - Unlocks are checked after each interaction
  - Once unlocked, new stimulus types or response variants become available
  - Unlocks can gate: stimulus types, play variants, behavioral states,
    collection behaviors, social behaviors

Two categories:
  1. CAPABILITY UNLOCKS — new things Scrit can do/say
  2. PERSONALITY EMERGENCE — existing behaviors gain new depth/variants
"""

from typing import Dict, List, Optional, Tuple
import random


# ─── Unlock Definitions ────────────────────────────────────────────────

class Unlock:
    def __init__(self, unlock_id: str, name: str, description: str,
                 conditions: List[Tuple[str, float, bool]],  # (chem, threshold, above)
                 flavor: str, category: str = "capability"):
        self.id = unlock_id
        self.name = name
        self.description = description
        self.conditions = conditions  # all must be met
        self.flavor = flavor
        self.category = category  # "capability" or "emergence"


# Master unlock table
UNLOCKS = [
    # ── Trust-gated ──
    Unlock(
        "first_eye_contact", "Eye Contact",
        "Scrit makes deliberate eye contact for the first time",
        [("trust", 0.25, True)],
        "Scrit looks at you. Not past you, not through you. *At* you. Something just changed.",
        "emergence"
    ),
    Unlock(
        "accept_petting", "Accepts Petting",
        "Scrit tolerates and eventually enjoys physical contact",
        [("trust", 0.40, True), ("cortisol", 0.5, False)],
        "He hunches slightly when you touch him — not flinching, making room.",
        "capability"
    ),
    Unlock(
        "shoulder_perch", "Shoulder Perch",
        "Scrit will land on you voluntarily",
        [("trust", 0.65, True), ("cortisol", 0.4, False)],
        "Your shoulder is a place now. He knows it.",
        "capability"
    ),
    Unlock(
        "treasure_sharing", "Treasure Sharing",
        "Scrit brings you items from his collection — real treasures, not just found scraps",
        [("trust", 0.70, True), ("serotonin", 0.5, True)],
        "He sets something down near you. Steps back. Watches. This one matters to him.",
        "capability"
    ),
    Unlock(
        "full_song", "First Song",
        "Scrit sings — complex vocalization, not just calls",
        [("trust", 0.90, True), ("serotonin", 0.6, True), ("loneliness", 0.3, False)],
        "A melody. Repetitive, variant, intentional. He learned this somewhere you weren't.",
        "emergence"
    ),

    # ── Curiosity-gated ──
    Unlock(
        "object_investigation", "Object Investigation",
        "Scrit actively investigates new objects instead of avoiding them",
        [("curiosity", 0.6, True)],
        "He approaches the thing he hasn't seen before. Pecks it. Picks it up. Drops it. Picks it up again.",
        "capability"
    ),
    Unlock(
        "puzzle_play", "Puzzle Play",
        "Scrit brings you puzzles — tangled string, latches, things to solve together",
        [("curiosity", 0.7, True), ("boredom", 0.4, True)],
        "He drops a tangled knot at your feet and hops back. He wants to see you figure it out. Then he wants to try.",
        "capability"
    ),
    Unlock(
        "tool_use", "Tool Use",
        "Scrit uses objects as tools — sticks to probe, leaves as blankets",
        [("curiosity", 0.8, True), ("intelligence", 0.6, True)],
        "He picks up the stick. Not to eat — to *use*. Pokes at something he can't reach. This is a different kind of mind.",
        "emergence"
    ),

    # ── Energy/growth-gated ──
    Unlock(
        "flight_display", "Flight Display",
        "Scrit performs aerial displays — dives, spirals, speed runs",
        [("fatigue", 0.2, False), ("serotonin", 0.5, True)],
        "He launches — fast, sharp, looping. Not going anywhere. Showing off.",
        "capability"
    ),
    Unlock(
        "foraging", "Active Foraging",
        "Scrit actively hunts/forages instead of passively finding things",
        [("fatigue", 0.4, False), ("hunger", 0.3, True)],
        "He's scratching at the ground with purpose. Pulls up a grub. He knows how to feed himself now.",
        "capability"
    ),

    # ── Chemistry-gated (oxytocin, serotonin, dopamine) ──
    Unlock(
        "mutual_preening", "Mutual Preening",
        "Scrit grooms you — picks at your hair, adjusts your clothes",
        [("oxytocin", 0.5, True), ("trust", 0.75, True)],
        "His beak is careful on your skin. He's grooming you. In corvid terms, this is intimacy.",
        "emergence"
    ),
    Unlock(
        "play_initiation", "Play Initiation",
        "Scrit initiates play on his own — not waiting for you to start",
        [("dopamine", 0.5, True), ("serotonin", 0.6, True)],
        "He drops something at your feet, hops back, and waits. His whole body says 'again.'",
        "capability"
    ),
    Unlock(
        "comfort_seeking", "Comfort Seeking",
        "Scrit seeks you out when stressed instead of hiding alone",
        [("oxytocin", 0.4, True), ("trust", 0.5, True), ("cortisol", 0.5, True)],
        "Something scared him. He came to you instead of the corner. That's new.",
        "emergence"
    ),

    # ── Boredom/growth-gated (personality emergence) ──
    Unlock(
        "nest_architect", "Nest Architect",
        "Scrit develops serious nest-building preferences and behaviors",
        [("boredom", 0.6, True), ("trust", 0.5, True), ("curiosity", 0.5, True)],
        "He's not just nesting. He's *designing*. The twig goes here. The feather goes there. He rearranges.",
        "emergence"
    ),
    Unlock(
        "collection_curation", "Collection Curation",
        "Scrit starts organizing his stash — sorting, comparing, curating",
        [("boredom", 0.7, True), ("curiosity", 0.6, True)],
        "He's laid everything out in a line. He picks one up, examines it, puts it in a different spot. He's curating.",
        "emergence"
    ),

    # ── Negative-state unlocks (hardship bonds) ──
    Unlock(
        "shared_grief", "Shared Grief",
        "After significant neglect, Scrit develops a particular quietness around you — not fear, but memory",
        [("trust", 0.3, True), ("cortisol", 0.7, True), ("loneliness", 0.7, True)],
        "He's not okay. But he's near you. There's a difference between being alone in it and having someone nearby.",
        "emergence"
    ),

    # ── Species/genetic-gated (placeholder for community version) ──
    # These would check self.species.traits or self.genetics
]


# ─── Unlock Manager ─────────────────────────────────────────────────────

class UnlockManager:
    """Tracks which unlocks have been earned."""

    def __init__(self):
        self.unlocked_ids: List[str] = []
        self.unlock_history: List[Dict] = []  # when each was unlocked

    def check_unlocks(self, chem_state: Dict[str, float]) -> List[Dict]:
        """
        Check all unlocks against current chemistry.
        Returns list of newly unlocked items.
        """
        new_unlocks = []

        for unlock in UNLOCKS:
            if unlock.id in self.unlocked_ids:
                continue

            # Check all conditions
            met = True
            for chem_name, threshold, above in unlock.conditions:
                value = chem_state.get(chem_name, 0)
                if above and value < threshold:
                    met = False
                    break
                if not above and value > threshold:
                    met = False
                    break

            if met:
                self.unlocked_ids.append(unlock.id)
                entry = {
                    "id": unlock.id,
                    "name": unlock.name,
                    "description": unlock.description,
                    "flavor": unlock.flavor,
                    "category": unlock.category,
                }
                new_unlocks.append(entry)
                self.unlock_history.append({
                    "id": unlock.id,
                    "name": unlock.name,
                    "unlocked_at": len(self.unlock_history) + 1,
                    "chem_snapshot": {k: round(v, 2) for k, v in chem_state.items()},
                })

        return new_unlocks

    def has(self, unlock_id: str) -> bool:
        return unlock_id in self.unlocked_ids

    def get_unlocked(self) -> List[Dict]:
        """Return all currently unlocked abilities."""
        return [
            {"id": u.id, "name": u.name, "category": u.category,
             "description": u.description}
            for u in UNLOCKS if u.id in self.unlocked_ids
        ]

    def get_available(self) -> List[Dict]:
        """Return unlocks that are close to being earned (for curiosity/hinting)."""
        return [
            {"id": u.id, "name": u.name,
             "conditions": [(c, t) for c, t, _ in u.conditions]}
            for u in UNLOCKS if u.id not in self.unlocked_ids
        ]

    def get_status(self) -> Dict:
        """Full unlock status for display."""
        total = len(UNLOCKS)
        earned = len(self.unlocked_ids)
        return {
            "total_unlocks": total,
            "earned": earned,
            "remaining": total - earned,
            "percentage": round(earned / total * 100, 1) if total > 0 else 0,
            "unlocked": self.get_unlocked(),
            "recent": self.unlock_history[-3:] if self.unlock_history else [],
        }

    def save(self) -> Dict:
        return {
            "unlocked_ids": self.unlocked_ids,
            "unlock_history": self.unlock_history,
        }

    def load(self, state: Dict):
        self.unlocked_ids = state.get("unlocked_ids", [])
        self.unlock_history = state.get("unlock_history", [])


# ─── Unlock-Modified Behavior Variants ──────────────────────────────────

# When a capability is unlocked, existing behaviors gain new variants
# These are layered ON TOP of the base behavioral matrix

UNLOCK_VARIANTS = {
    "puzzle_play": {
        "boredom": [
            "Scrit brings you a small wooden box with a latch. He watches you open it. He closes it. He wants you to do it again.",
            "A tangle of copper wire. He drops it at your feet and sits back. Solve it. He's watching how you think.",
        ],
    },
    "play_initiation": {
        "boredom": [
            "Scrit drops a pebble on your hand. Looks at you. Drops another. He's keeping score.",
            "He nudges your finger with his beak, then hops back three rapid steps. Chase. Now.",
        ],
    },
    "comfort_seeking": {
        "stress": [
            "Something startled him. He's on your shoulder, pressed against your neck. His heartbeat is fast.",
            "He lands on your knee and doesn't pretend it's for any reason other than needing you right now.",
        ],
    },
    "treasure_sharing": {
        "happiness": [
            "He brings you his favorite glass bead. The one he sleeps next to. He sets it in your palm and doesn't take it back.",
            "A small, worn coin. He's had it for weeks. He offers it to you with both feet, like presenting a gift.",
        ],
    },
    "mutual_preening": {
        "trust": [
            "His beak finds a tangle in your hair and works at it with terrifying gentleness. He's being careful with you.",
            "He adjusts the collar of your shirt. He doesn't know what it does. He just wants everything to be right.",
        ],
    },
    "nest_architect": {
        "boredom": [
            "He's completely restructured the nest. The feather goes on the left now. He moved it three times to decide.",
            "He carries a strip of fabric to the nest, tests it against the edge, repositions it. This is architecture.",
        ],
    },
}


def get_unlock_variant(unlock_id: str, drive_name: str,
                       base_text: str) -> Optional[str]:
    """
    If an unlock is active and has variants for this drive,
    return enhanced text. Otherwise return None (use base).
    """
    if unlock_id in UNLOCK_VARIANTS and drive_name in UNLOCK_VARIANTS[unlock_id]:
        return random.choice(UNLOCK_VARIANTS[unlock_id][drive_name])
    return None
