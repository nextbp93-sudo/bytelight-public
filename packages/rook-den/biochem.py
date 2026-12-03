"""
Corvid Biochemistry System
Creatures-inspired chemical simulation. Chemicals rise and fall over time,
interact with each other through reactions, and drive emergent behavior.

The crow doesn't have scripted moods — it has chemistry.
"""

import math
from dataclasses import dataclass
from typing import Dict, List, Tuple


@dataclass
class Chemical:
    """A single chemical in the crow's system."""
    name: str
    level: float = 0.0          # 0.0 to 1.0
    decay_rate: float = 0.01    # per tick (how fast it naturally decreases)
    growth_rate: float = 0.0    # per tick (how fast it naturally increases)
    min_level: float = 0.0
    max_level: float = 1.0

    def tick(self, dt: float = 1.0):
        """Natural decay/growth per time unit."""
        self.level += (self.growth_rate - self.decay_rate) * dt
        self.level = max(self.min_level, min(self.max_level, self.level))

    def adjust(self, amount: float):
        """Direct adjustment (from reactions, stimuli, etc)."""
        self.level = max(self.min_level, min(self.max_level, self.level + amount))


@dataclass
class Reaction:
    """A chemical reaction: when conditions are met, produce effects."""
    name: str
    # Conditions: list of (chemical_name, threshold, above=True/below=False)
    conditions: List[Tuple[str, float, bool]]
    # Effects: list of (chemical_name, amount_change)
    effects: List[Tuple[str, float]]
    rate: float = 1.0  # how strongly this reaction fires


class BiochemSystem:
    """The crow's internal chemistry."""

    def __init__(self):
        self.chemicals: Dict[str, Chemical] = {}
        self.reactions: List[Reaction] = []
        self._init_chemicals()
        self._init_reactions()
        self.age_ticks: int = 0

    def _init_chemicals(self):
        """Initialize the crow's chemical palette."""
        chems = [
            # Metabolic
            Chemical("glucose", level=0.7, decay_rate=0.008, growth_rate=0.0),
            Chemical("melatonin", level=0.0, decay_rate=0.02, growth_rate=0.0),

            # Stress / alertness
            Chemical("cortisol", level=0.1, decay_rate=0.005, growth_rate=0.002),
            Chemical("adrenaline", level=0.0, decay_rate=0.04, growth_rate=0.0),

            # Reward / bonding
            Chemical("dopamine", level=0.3, decay_rate=0.015, growth_rate=0.0),
            Chemical("oxytocin", level=0.2, decay_rate=0.003, growth_rate=0.0),
            Chemical("serotonin", level=0.4, decay_rate=0.008, growth_rate=0.001),

            # Drives (these are more like drive-chemicals that rise when unsatisfied)
            Chemical("hunger", level=0.2, decay_rate=0.0, growth_rate=0.006),
            Chemical("boredom", level=0.1, decay_rate=0.0, growth_rate=0.005),
            Chemical("loneliness", level=0.2, decay_rate=0.0, growth_rate=0.004),
            Chemical("fatigue", level=0.1, decay_rate=0.0, growth_rate=0.003),

            # Emergent personality chemicals (accumulate very slowly)
            Chemical("trust", level=0.1, decay_rate=0.001, growth_rate=0.0),
            Chemical("wariness", level=0.2, decay_rate=0.001, growth_rate=0.0),
            Chemical("curiosity_trait", level=0.5, decay_rate=0.0005, growth_rate=0.001),
        ]
        for c in chems:
            self.chemicals[c.name] = c

    def _init_reactions(self):
        """Chemical reactions — where emergence happens."""
        self.reactions = [
            # Eating produces glucose, reduces hunger, small dopamine hit
            # (triggered externally via stimulus, not here)

            # High hunger + low glucose → cortisol rises (stress from deprivation)
            Reaction("hunger_stress",
                conditions=[("hunger", 0.6, True), ("glucose", 0.3, False)],
                effects=[("cortisol", 0.02)]),

            # High cortisol + low oxytocin → wariness builds
            Reaction("stress_without_comfort",
                conditions=[("cortisol", 0.5, True), ("oxytocin", 0.3, False)],
                effects=[("wariness", 0.005), ("trust", -0.002)]),

            # High oxytocin + low cortisol → trust builds slowly
            Reaction("safe_bonding",
                conditions=[("oxytocin", 0.4, True), ("cortisol", 0.3, False)],
                effects=[("trust", 0.003), ("wariness", -0.002)]),

            # High boredom + adequate glucose → curiosity trait grows
            Reaction("boredom_to_curiosity",
                conditions=[("boredom", 0.5, True), ("glucose", 0.3, True)],
                effects=[("curiosity_trait", 0.002), ("boredom", -0.01)]),

            # High fatigue + high melatonin → serotonin drops (cranky tired)
            Reaction("exhaustion",
                conditions=[("fatigue", 0.7, True), ("melatonin", 0.5, True)],
                effects=[("serotonin", -0.02), ("cortisol", 0.01)]),

            # Sleep recovery: high fatigue when sleeping reduces fatigue
            # (handled in crow.py when sleep action is active)

            # Dopamine burst + serotonin → contentment cascade
            Reaction("reward_cascade",
                conditions=[("dopamine", 0.5, True), ("serotonin", 0.4, True)],
                effects=[("cortisol", -0.02), ("boredom", -0.03)]),

            # Loneliness + boredom compound → irritability
            Reaction("lonely_bored",
                conditions=[("loneliness", 0.5, True), ("boredom", 0.5, True)],
                effects=[("cortisol", 0.015), ("serotonin", -0.01)]),

            # High trust + interaction → oxytocin amplified
            Reaction("trust_amplifies_bonding",
                conditions=[("trust", 0.5, True), ("oxytocin", 0.3, True)],
                effects=[("oxytocin", 0.005), ("serotonin", 0.005)]),

            # High wariness + sudden stimulus → adrenaline spike
            Reaction("wary_startle",
                conditions=[("wariness", 0.5, True), ("adrenaline", 0.3, True)],
                effects=[("cortisol", 0.03), ("adrenaline", 0.02)]),
        ]

    def tick(self, dt: float = 1.0, hour_of_day: float = None):
        """Advance one time step."""
        # Natural chemical decay/growth
        for chem in self.chemicals.values():
            chem.tick(dt)

        # Circadian rhythm — melatonin follows time of day
        if hour_of_day is not None:
            # Peak melatonin at 2-4 AM, lowest at 2 PM
            melatonin_target = max(0, math.sin((hour_of_day - 14) * math.pi / 12)) * 0.8
            current = self.chemicals["melatonin"].level
            self.chemicals["melatonin"].level += (melatonin_target - current) * 0.05 * dt

        # Run reactions
        for reaction in self.reactions:
            if self._check_conditions(reaction.conditions):
                for chem_name, amount in reaction.effects:
                    if chem_name in self.chemicals:
                        self.chemicals[chem_name].adjust(amount * reaction.rate * dt)

        self.age_ticks += 1

    def _check_conditions(self, conditions: List[Tuple[str, float, bool]]) -> bool:
        """Check if all conditions for a reaction are met."""
        for chem_name, threshold, above in conditions:
            if chem_name not in self.chemicals:
                return False
            level = self.chemicals[chem_name].level
            if above and level < threshold:
                return False
            if not above and level >= threshold:
                return False
        return True

    def apply_stimulus(self, stimulus: str):
        """Apply external stimulus effects to chemistry."""
        effects = {
            "feed": [("glucose", 0.3), ("hunger", -0.4), ("dopamine", 0.1),
                     ("loneliness", -0.05)],
            "play": [("dopamine", 0.2), ("boredom", -0.3), ("loneliness", -0.15),
                     ("glucose", -0.05), ("fatigue", 0.05), ("oxytocin", 0.08)],
            "talk": [("loneliness", -0.2), ("oxytocin", 0.06), ("boredom", -0.1),
                     ("serotonin", 0.05)],
            "pet": [("oxytocin", 0.15), ("cortisol", -0.1), ("loneliness", -0.2),
                    ("serotonin", 0.08), ("wariness", -0.02)],
            "poke": [("adrenaline", 0.2), ("cortisol", 0.1), ("boredom", -0.1),
                     ("wariness", 0.03)],
            "gift_accepted": [("dopamine", 0.15), ("oxytocin", 0.1),
                              ("serotonin", 0.1), ("trust", 0.005)],
            "gift_declined": [("cortisol", 0.05), ("dopamine", -0.05),
                              ("wariness", 0.01)],
            "receive_gift": [("dopamine", 0.15), ("oxytocin", 0.12),
                             ("loneliness", -0.15), ("boredom", -0.2),
                             ("trust", 0.003), ("curiosity_trait", 0.02)],
            "trade_complete": [("dopamine", 0.2), ("oxytocin", 0.08),
                               ("boredom", -0.25), ("trust", 0.006),
                               ("curiosity_trait", 0.015), ("loneliness", -0.1)],
            "trade_refused": [("wariness", 0.015), ("cortisol", 0.03)],
        }
        if stimulus in effects:
            for chem_name, amount in effects[stimulus]:
                if chem_name in self.chemicals:
                    self.chemicals[chem_name].adjust(amount)

    def apply_passive_welfare_limits(self, trust_floor: float):
        """Keep unattended decay dramatic, but safely recoverable.

        Quiet time may leave the crow needy or wary, but it must not erase an
        established bond or pin every care meter at an extreme. Direct
        interactions still use the full chemical range; these rails apply only
        while time advances without a caretaker action.
        """
        upper_limits = {
            "hunger": 0.68,
            "boredom": 0.72,
            "loneliness": 0.72,
            "fatigue": 0.65,
            "cortisol": 0.55,
            "wariness": 0.62,
        }
        lower_limits = {
            "glucose": 0.20,
            "oxytocin": 0.08,
            "serotonin": 0.30,
        }

        for name, limit in upper_limits.items():
            chemical = self.chemicals[name]
            chemical.level = min(chemical.level, limit)

        for name, limit in lower_limits.items():
            chemical = self.chemicals[name]
            chemical.level = max(chemical.level, limit)

        # Time apart can make Rook miss his people; it cannot make him forget
        # what their relationship has already earned.
        trust = self.chemicals["trust"]
        trust.level = max(trust.level, trust_floor)

    def get_state(self) -> Dict[str, float]:
        """Get all chemical levels as a dict."""
        return {name: round(chem.level, 4) for name, chem in self.chemicals.items()}

    def get_drive_state(self) -> Dict[str, float]:
        """Get primary drives for decision-making."""
        return {
            "hunger": self.chemicals["hunger"].level,
            "boredom": self.chemicals["boredom"].level,
            "loneliness": self.chemicals["loneliness"].level,
            "fatigue": self.chemicals["fatigue"].level,
            "stress": self.chemicals["cortisol"].level,
            "happiness": self.chemicals["serotonin"].level,
            "energy": 1.0 - self.chemicals["fatigue"].level,
            "curiosity": self.chemicals["curiosity_trait"].level,
            "trust": self.chemicals["trust"].level,
            "wariness": self.chemicals["wariness"].level,
        }

    def load_state(self, state: Dict[str, float]):
        """Restore chemical levels from saved state."""
        for name, level in state.items():
            if name in self.chemicals:
                self.chemicals[name].level = level

    def get_mood_summary(self) -> str:
        """Human-readable mood based on dominant chemicals."""
        drives = self.get_drive_state()

        # Find dominant state
        if drives["fatigue"] > 0.7:
            return "exhausted"
        if drives["hunger"] > 0.7:
            return "ravenous"
        if drives["stress"] > 0.6 and drives["trust"] < 0.3:
            return "agitated"
        if drives["loneliness"] > 0.6:
            return "lonely"
        if drives["boredom"] > 0.6 and drives["energy"] > 0.4:
            return "restless"
        if drives["happiness"] > 0.6 and drives["trust"] > 0.5:
            return "content"
        if drives["happiness"] > 0.5:
            return "calm"
        if drives["curiosity"] > 0.6 and drives["energy"] > 0.5:
            return "curious"
        if drives["wariness"] > 0.5:
            return "wary"
        if drives["fatigue"] > 0.5:
            return "drowsy"
        return "neutral"
