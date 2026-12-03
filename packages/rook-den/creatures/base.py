"""
Creature Species Definition
Each species defines personality through chemistry, messages, and flavor.
The engine handles the emergence — species just set the starting conditions
and the voice.
"""

from dataclasses import dataclass, field
from typing import Dict, List, Optional


# Global registry of available species
SPECIES_REGISTRY: Dict[str, "CreatureSpecies"] = {}


def register_species(species: "CreatureSpecies"):
    """Register a species in the global registry."""
    SPECIES_REGISTRY[species.id] = species
    return species


@dataclass
class PlayType:
    """Definition for a play interaction type."""
    name: str
    # Chemistry effects: list of (chemical_name, amount)
    effects: List[tuple]
    messages_high_trust: List[str]
    messages_low_trust: List[str]


@dataclass
class CreatureSpecies:
    """
    Everything that makes a species feel different.
    The engine is the body. This is the soul.
    """
    # Identity
    id: str                    # machine name: "corvid", "fox", etc.
    display_name: str          # "Corvid", "Fox", etc.
    emoji: str                 # 🐦‍⬛, 🦊, etc.
    description: str           # one-line personality pitch

    # Starting chemistry — what makes this creature feel different from tick 1
    starting_chemistry: Dict[str, float] = field(default_factory=dict)

    # Mood emoji overrides (species can have unique mood emojis)
    mood_emojis: Dict[str, str] = field(default_factory=dict)

    # Message templates — keyed by action type, sub-keyed by trust level
    # Each is a list of strings with {name} placeholder
    messages: Dict[str, Dict[str, List[str]]] = field(default_factory=dict)

    # Play types available to this species
    play_types: Dict[str, PlayType] = field(default_factory=dict)

    # Collection flavor
    shiny_words: List[str] = field(default_factory=list)
    found_objects: List[str] = field(default_factory=list)

    # Gift response templates
    gift_accept_high_trust: List[str] = field(default_factory=list)
    gift_accept_mid_trust: List[str] = field(default_factory=list)
    gift_accept_low_trust: List[str] = field(default_factory=list)
    gift_reject_stressed: List[str] = field(default_factory=list)
    gift_reject_normal: List[str] = field(default_factory=list)

    # Trade response templates
    trade_accept_treasured: List[str] = field(default_factory=list)
    trade_accept_valued: List[str] = field(default_factory=list)
    trade_accept_normal: List[str] = field(default_factory=list)
    trade_reject_treasured: List[str] = field(default_factory=list)
    trade_reject_stressed: List[str] = field(default_factory=list)
    trade_reject_normal: List[str] = field(default_factory=list)

    # Unique mechanic (optional — species-specific behavior)
    # Defined as a string key that the engine checks for
    unique_mechanic: Optional[str] = None
    unique_mechanic_description: Optional[str] = None

    def get_message(self, action: str, trust: float, name: str) -> str:
        """Get a random message for an action based on trust level."""
        import random
        action_msgs = self.messages.get(action, {})

        if trust > 0.6:
            pool = action_msgs.get("high", action_msgs.get("mid", []))
        elif trust > 0.3:
            pool = action_msgs.get("mid", action_msgs.get("low", []))
        else:
            pool = action_msgs.get("low", [])

        if not pool:
            return f"{name} does something."

        msg = random.choice(pool)
        return msg.format(name=name)

    def get_mood_emoji(self, mood: str) -> str:
        """Get emoji for a mood state, with species-specific overrides."""
        defaults = {
            "content": "🖤",
            "calm": "🪶",
            "curious": "👁️",
            "restless": "⚡",
            "lonely": "🌧️",
            "exhausted": "😮‍💨",
            "ravenous": "🍖",
            "agitated": "⚔️",
            "wary": "👀",
            "drowsy": "🌙",
            "neutral": self.emoji,
        }
        defaults.update(self.mood_emojis)
        return defaults.get(mood, self.emoji)

    def get_play_message(self, play_type: str, trust: float, name: str) -> str:
        """Get a play message for a specific play type."""
        import random
        pt = self.play_types.get(play_type)
        if not pt:
            return f"{name} plays."

        if trust > 0.4:
            pool = pt.messages_high_trust
        else:
            pool = pt.messages_low_trust

        msg = random.choice(pool)
        return msg.format(name=name)

    def get_gift_accept_message(self, trust: float, content: str, name: str) -> str:
        """Get gift acceptance message based on trust."""
        import random
        if trust > 0.6:
            pool = self.gift_accept_high_trust
        elif trust > 0.3:
            pool = self.gift_accept_mid_trust
        else:
            pool = self.gift_accept_low_trust

        if not pool:
            return f'{name} takes "{content}".'
        return random.choice(pool).format(name=name, content=content)

    def get_gift_reject_message(self, stress: float, content: str, name: str) -> str:
        """Get gift rejection message."""
        import random
        if stress > 0.6:
            pool = self.gift_reject_stressed
        else:
            pool = self.gift_reject_normal
        if not pool:
            return f'{name} pushes "{content}" back.'
        return random.choice(pool).format(name=name, content=content)

    def get_trade_accept_message(self, offering: str, getting: str,
                                  treasured: bool, value: float, name: str) -> str:
        """Get trade acceptance message."""
        import random
        if treasured:
            pool = self.trade_accept_treasured
        elif value > 0.8:
            pool = self.trade_accept_valued
        else:
            pool = self.trade_accept_normal
        if not pool:
            return f'{name} trades "{offering}" for "{getting}".'
        return random.choice(pool).format(
            name=name, offering=offering, getting=getting)

    def get_trade_reject_message(self, offering: str, his_item: str,
                                  treasured: bool, stress: float, name: str) -> str:
        """Get trade rejection message."""
        import random
        if treasured:
            pool = self.trade_reject_treasured
        elif stress > 0.5:
            pool = self.trade_reject_stressed
        else:
            pool = self.trade_reject_normal
        if not pool:
            return f'{name} keeps "{his_item}".'
        return random.choice(pool).format(
            name=name, offering=offering, his_item=his_item)
