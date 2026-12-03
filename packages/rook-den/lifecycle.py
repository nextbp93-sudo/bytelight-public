"""
Corvid Lifecycle System
Birth → Baby → Adult → Elder → Death → Ghost → Fade

Death is emergent, not timed. A creature dies when its chemistry can
no longer sustain itself. How you loved it determines what it leaves behind.
"""

import time
import random
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple
from enum import Enum


class LifeStage(Enum):
    """Stages of a creature's life."""
    BABY = "baby"
    ADULT = "adult"
    ELDER = "elder"
    DEAD = "dead"
    GHOST = "ghost"
    FADED = "faded"

    @property
    def is_alive(self) -> bool:
        return self in (LifeStage.BABY, LifeStage.ADULT, LifeStage.ELDER)

    @property
    def is_present(self) -> bool:
        """Still around in some form."""
        return self in (LifeStage.BABY, LifeStage.ADULT,
                        LifeStage.ELDER, LifeStage.GHOST)


@dataclass
class LifecycleState:
    """
    Tracks a creature's position in the lifecycle.
    Aging is a slow modifier on chemistry efficiency.
    Death is emergent from chemistry failure.
    """
    stage: LifeStage = LifeStage.ADULT
    birth_tick: int = 0
    current_tick: int = 0

    # Longevity gene (from genetics) — higher = lives longer
    longevity: float = 1.0

    # Aging accumulator — slowly increases over time
    aging_factor: float = 0.0  # 0.0 = young, 1.0+ = very old

    # Baby stage tracking
    baby_stability_score: float = 0.0  # Increases as chemistry stabilizes
    baby_graduation_threshold: float = 15.0  # Score needed to graduate

    # Death tracking
    near_death_ticks: int = 0  # How many ticks the creature has been critical
    death_threshold: int = 5  # Consecutive critical ticks before death

    # Ghost tracking
    ghost_strength: float = 0.0  # Set from trust at death
    ghost_decay_rate: float = 0.002  # How fast ghost fades
    ghost_behaviors: List[str] = field(default_factory=list)  # Residual loops

    # Care quality tracking (affects aging rate)
    care_quality_history: List[float] = field(default_factory=list)

    # Stats
    total_life_ticks: int = 0
    cause_of_death: Optional[str] = None

    @property
    def age_ticks(self) -> int:
        """How many ticks the creature has lived."""
        return self.current_tick - self.birth_tick

    @property
    def is_alive(self) -> bool:
        return self.stage.is_alive

    @property
    def is_baby(self) -> bool:
        return self.stage == LifeStage.BABY

    @property
    def is_elder(self) -> bool:
        return self.stage == LifeStage.ELDER

    @property
    def is_ghost(self) -> bool:
        return self.stage == LifeStage.GHOST

    def tick(self, chemistry: Dict[str, float],
             brain_weights: Optional[object] = None) -> List[dict]:
        """
        Advance lifecycle by one tick. Returns events (stage transitions, death, etc).
        """
        self.current_tick += 1
        events = []

        if self.stage == LifeStage.BABY:
            events.extend(self._tick_baby(chemistry))
        elif self.stage == LifeStage.ADULT:
            events.extend(self._tick_adult(chemistry))
        elif self.stage == LifeStage.ELDER:
            events.extend(self._tick_elder(chemistry))
        elif self.stage == LifeStage.GHOST:
            events.extend(self._tick_ghost())

        if self.stage.is_alive:
            self.total_life_ticks += 1

        return events

    def _tick_baby(self, chemistry: Dict[str, float]) -> List[dict]:
        """
        Baby stage: volatile chemistry, fast learning, needy.
        Graduates when chemistry stabilizes.
        """
        events = []

        # Track stability — low variance in key chemicals = maturing
        key_chems = ["serotonin", "dopamine", "cortisol", "oxytocin"]
        avg_level = sum(chemistry.get(c, 0.5) for c in key_chems) / len(key_chems)
        variance = sum(abs(chemistry.get(c, 0.5) - avg_level)
                       for c in key_chems) / len(key_chems)

        # Low variance and decent overall levels = stability
        if variance < 0.15 and avg_level > 0.3:
            self.baby_stability_score += 1.0
        elif variance < 0.2:
            self.baby_stability_score += 0.3
        else:
            # High variance — still volatile
            self.baby_stability_score -= 0.1
            self.baby_stability_score = max(0, self.baby_stability_score)

        # Care quality affects graduation speed
        trust = chemistry.get("trust", 0.1)
        cortisol = chemistry.get("cortisol", 0.1)
        if trust > 0.2 and cortisol < 0.4:
            self.baby_stability_score += 0.2  # Loved babies mature faster

        # Graduation check
        if self.baby_stability_score >= self.baby_graduation_threshold:
            self.stage = LifeStage.ADULT
            events.append({
                "type": "stage_transition",
                "from": "baby",
                "to": "adult",
                "message": "has grown up. The baby stage is over — "
                           "but everything it learned stays.",
            })

        return events

    def _tick_adult(self, chemistry: Dict[str, float]) -> List[dict]:
        """
        Adult stage: normal operation, slow aging.
        """
        events = []

        # Age slowly
        base_aging_rate = 0.0005 / max(0.5, self.longevity)

        # Care quality modifies aging
        care = self._assess_care_quality(chemistry)
        self.care_quality_history.append(care)
        if len(self.care_quality_history) > 100:
            self.care_quality_history = self.care_quality_history[-100:]

        # Good care slows aging, poor care accelerates it
        avg_care = sum(self.care_quality_history[-20:]) / max(1, len(self.care_quality_history[-20:]))
        if avg_care > 0.6:
            aging_modifier = 0.7  # Good care = slower aging
        elif avg_care < 0.3:
            aging_modifier = 1.4  # Poor care = faster aging
        else:
            aging_modifier = 1.0

        self.aging_factor += base_aging_rate * aging_modifier

        # Transition to elder when aging factor hits threshold
        if self.aging_factor >= 0.6:
            self.stage = LifeStage.ELDER
            events.append({
                "type": "stage_transition",
                "from": "adult",
                "to": "elder",
                "message": "is getting older. The same reactions cost more now. "
                           "Recovery takes longer.",
            })

        return events

    def _tick_elder(self, chemistry: Dict[str, float]) -> List[dict]:
        """
        Elder stage: accelerated aging, chemistry becomes harder to maintain.
        Death when chemistry can no longer sustain itself.
        """
        events = []

        # Aging accelerates
        base_aging_rate = 0.001 / max(0.5, self.longevity)

        care = self._assess_care_quality(chemistry)
        self.care_quality_history.append(care)
        if len(self.care_quality_history) > 100:
            self.care_quality_history = self.care_quality_history[-100:]

        avg_care = sum(self.care_quality_history[-20:]) / max(1, len(self.care_quality_history[-20:]))
        aging_modifier = 0.8 if avg_care > 0.6 else (1.5 if avg_care < 0.3 else 1.0)

        self.aging_factor += base_aging_rate * aging_modifier

        # Critical state check — is chemistry failing?
        is_critical = self._check_critical(chemistry)

        if is_critical:
            self.near_death_ticks += 1
            if self.near_death_ticks == 1:
                events.append({
                    "type": "health_warning",
                    "message": "is struggling. Chemistry is unstable.",
                })
            elif self.near_death_ticks == 3:
                events.append({
                    "type": "health_critical",
                    "message": "is fading. Not much time left.",
                })

            if self.near_death_ticks >= self.death_threshold:
                events.extend(self._die(chemistry))
        else:
            # Recovery — reset counter if they stabilize
            if self.near_death_ticks > 0:
                self.near_death_ticks = max(0, self.near_death_ticks - 1)

        return events

    def _tick_ghost(self) -> List[dict]:
        """Ghost slowly fades over time."""
        events = []

        self.ghost_strength -= self.ghost_decay_rate

        if self.ghost_strength <= 0:
            self.ghost_strength = 0
            self.stage = LifeStage.FADED
            events.append({
                "type": "stage_transition",
                "from": "ghost",
                "to": "faded",
                "message": "has faded completely. Only the things it loved remain.",
            })

        return events

    def _check_critical(self, chemistry: Dict[str, float]) -> bool:
        """
        Check if chemistry state is unsustainable.
        Old creatures can't recover from what young ones shrug off.
        """
        glucose = chemistry.get("glucose", 0.5)
        cortisol = chemistry.get("cortisol", 0.0)
        serotonin = chemistry.get("serotonin", 0.5)
        fatigue = chemistry.get("fatigue", 0.0)
        hunger = chemistry.get("hunger", 0.0)

        # Aging makes thresholds harder to meet
        aging_penalty = self.aging_factor * 0.3

        # Critical if multiple systems are failing simultaneously
        critical_count = 0
        if glucose < (0.15 + aging_penalty):
            critical_count += 1
        if cortisol > (0.8 - aging_penalty):
            critical_count += 1
        if serotonin < (0.1 + aging_penalty):
            critical_count += 1
        if fatigue > (0.85 - aging_penalty):
            critical_count += 1
        if hunger > (0.85 - aging_penalty):
            critical_count += 1

        # Young creatures need 4+ critical systems to be in danger
        # Old creatures only need 2-3
        threshold = max(2, 4 - int(self.aging_factor * 3))

        return critical_count >= threshold

    def _die(self, chemistry: Dict[str, float]) -> List[dict]:
        """
        Death transition. Trust inverts to ghost strength.
        """
        events = []

        trust = chemistry.get("trust", 0.0)
        self.cause_of_death = self._determine_cause(chemistry)

        self.stage = LifeStage.DEAD
        events.append({
            "type": "death",
            "cause": self.cause_of_death,
            "age_ticks": self.total_life_ticks,
            "message": f"has died. {self.cause_of_death}",
        })

        # Transition to ghost
        self.ghost_strength = trust  # High trust = strong ghost
        if self.ghost_strength > 0.1:
            self.stage = LifeStage.GHOST
            events.append({
                "type": "stage_transition",
                "from": "dead",
                "to": "ghost",
                "message": "lingers. Not gone — just different now.",
                "ghost_strength": round(self.ghost_strength, 2),
            })
        else:
            # Low trust = thin ghost, goes straight to faded
            self.stage = LifeStage.FADED
            events.append({
                "type": "stage_transition",
                "from": "dead",
                "to": "faded",
                "message": "is gone. There wasn't enough between you to leave a mark.",
            })

        return events

    def _determine_cause(self, chemistry: Dict[str, float]) -> str:
        """Determine likely cause of death from chemistry state."""
        glucose = chemistry.get("glucose", 0.5)
        cortisol = chemistry.get("cortisol", 0.0)
        fatigue = chemistry.get("fatigue", 0.0)
        hunger = chemistry.get("hunger", 0.0)
        loneliness = chemistry.get("loneliness", 0.0)

        causes = []
        if hunger > 0.8:
            causes.append("Starved")
        if fatigue > 0.85:
            causes.append("Exhaustion")
        if cortisol > 0.8:
            causes.append("Overwhelming stress")
        if loneliness > 0.8:
            causes.append("Faded from neglect")
        if glucose < 0.1:
            causes.append("System failure")

        if not causes:
            if self.aging_factor > 0.9:
                return "Lived a full life. Simply stopped."
            return "Quietly, in the night."

        return ". ".join(causes) + "."

    def _assess_care_quality(self, chemistry: Dict[str, float]) -> float:
        """
        Assess current care quality from chemistry state.
        Returns 0.0-1.0 where higher = better cared for.
        """
        # Good indicators
        score = 0.0
        score += min(1.0, chemistry.get("serotonin", 0.0)) * 0.25
        score += min(1.0, chemistry.get("oxytocin", 0.0)) * 0.2
        score += min(1.0, chemistry.get("trust", 0.0)) * 0.15
        score += (1.0 - chemistry.get("hunger", 0.0)) * 0.15
        score += (1.0 - chemistry.get("loneliness", 0.0)) * 0.15
        score += (1.0 - chemistry.get("cortisol", 0.0)) * 0.1
        return max(0.0, min(1.0, score))

    def get_aging_modifiers(self) -> Dict[str, float]:
        """
        Get chemistry modifiers from aging.
        Applied to the biochemistry system each tick.
        Aging makes everything harder — same reactions cost more,
        recovery takes longer.
        """
        if not self.is_alive:
            return {}

        modifiers = {}

        if self.stage == LifeStage.BABY:
            # Babies: volatile chemistry, faster reactions
            modifiers["reaction_multiplier"] = 1.5  # Reactions hit harder
            modifiers["decay_multiplier"] = 1.3     # Chemicals decay faster
            modifiers["growth_multiplier"] = 1.3    # Drives grow faster
            modifiers["learning_rate"] = 2.0        # Brain learns faster

        elif self.stage == LifeStage.ELDER:
            # Elders: sluggish chemistry, slower recovery
            efficiency = max(0.4, 1.0 - (self.aging_factor - 0.6) * 0.8)
            modifiers["reaction_multiplier"] = efficiency
            modifiers["decay_multiplier"] = 0.8     # Chemicals decay slower (harder to shift)
            modifiers["growth_multiplier"] = 1.2    # Drives grow slightly faster
            modifiers["learning_rate"] = 0.3        # Brain learns slowly

        else:
            # Adult: normal operation
            modifiers["reaction_multiplier"] = 1.0
            modifiers["decay_multiplier"] = 1.0
            modifiers["growth_multiplier"] = 1.0
            modifiers["learning_rate"] = 1.0

        return modifiers

    # --- Ghost methods ---

    def interact_with_ghost(self, interaction: str) -> Optional[str]:
        """
        Interact with a ghost. Can't feed it. Can talk to it,
        leave offerings, keep its things.
        """
        if self.stage != LifeStage.GHOST:
            return None

        if interaction == "talk":
            # Strengthen ghost slightly
            self.ghost_strength = min(1.0, self.ghost_strength + 0.01)
            responses = [
                "Something in the room shifts. Not sound. Presence.",
                "The air gets heavier for a moment. It heard you.",
                "A shadow that shouldn't be there. Then gone.",
                "You feel watched. Not menacing. Familiar.",
            ]
            return random.choice(responses)

        elif interaction == "offering":
            self.ghost_strength = min(1.0, self.ghost_strength + 0.02)
            responses = [
                "The offering sits there. In the morning, it's been moved.",
                "Something was here. Something took notice.",
            ]
            return random.choice(responses)

        elif interaction == "feed":
            return "Ghosts don't eat. You know this."

        elif interaction == "play":
            return "It watches you. From wherever it is now, it watches."

        return None

    def ghost_behavior(self) -> Optional[str]:
        """
        Generate a ghost behavioral loop from residual neural patterns.
        Called during daemon ticks for ghost-stage creatures.
        """
        if self.stage != LifeStage.GHOST or self.ghost_strength <= 0:
            return None

        # Stronger ghosts are more active
        if random.random() > self.ghost_strength:
            return None

        behaviors = [
            "A trinket in the nest sparkles slightly. No light source nearby.",
            "The temperature drops for a moment. Just a moment.",
            "Something rustles. Nothing's there.",
            "A shadow moves wrong. Then corrects itself.",
            "You hear a sound. Almost like a caw. Almost.",
            "An item appears in a place you didn't leave it.",
            "The nest looks... arranged. Like someone was here.",
        ]

        if self.ghost_behaviors:
            # Use residual behaviors from life if available
            behaviors.extend(self.ghost_behaviors)

        return random.choice(behaviors)

    def to_dict(self) -> dict:
        return {
            "stage": self.stage.value,
            "birth_tick": self.birth_tick,
            "current_tick": self.current_tick,
            "longevity": self.longevity,
            "aging_factor": round(self.aging_factor, 6),
            "baby_stability_score": round(self.baby_stability_score, 4),
            "baby_graduation_threshold": self.baby_graduation_threshold,
            "near_death_ticks": self.near_death_ticks,
            "death_threshold": self.death_threshold,
            "ghost_strength": round(self.ghost_strength, 4),
            "ghost_decay_rate": self.ghost_decay_rate,
            "ghost_behaviors": self.ghost_behaviors,
            "care_quality_history": [round(c, 4) for c in self.care_quality_history[-50:]],
            "total_life_ticks": self.total_life_ticks,
            "cause_of_death": self.cause_of_death,
        }

    @classmethod
    def from_dict(cls, d: dict) -> "LifecycleState":
        state = cls()
        state.stage = LifeStage(d.get("stage", "adult"))
        state.birth_tick = d.get("birth_tick", 0)
        state.current_tick = d.get("current_tick", 0)
        state.longevity = d.get("longevity", 1.0)
        state.aging_factor = d.get("aging_factor", 0.0)
        state.baby_stability_score = d.get("baby_stability_score", 0.0)
        state.baby_graduation_threshold = d.get("baby_graduation_threshold", 15.0)
        state.near_death_ticks = d.get("near_death_ticks", 0)
        state.death_threshold = d.get("death_threshold", 5)
        state.ghost_strength = d.get("ghost_strength", 0.0)
        state.ghost_decay_rate = d.get("ghost_decay_rate", 0.002)
        state.ghost_behaviors = d.get("ghost_behaviors", [])
        state.care_quality_history = d.get("care_quality_history", [])
        state.total_life_ticks = d.get("total_life_ticks", 0)
        state.cause_of_death = d.get("cause_of_death")
        return state


def create_baby_lifecycle(longevity: float = 1.0,
                          current_tick: int = 0) -> LifecycleState:
    """Create a lifecycle state for a newborn creature."""
    return LifecycleState(
        stage=LifeStage.BABY,
        birth_tick=current_tick,
        current_tick=current_tick,
        longevity=longevity,
    )


def create_adult_lifecycle(longevity: float = 1.0,
                           current_tick: int = 0) -> LifecycleState:
    """Create a lifecycle state for a first-gen adult creature."""
    return LifecycleState(
        stage=LifeStage.ADULT,
        birth_tick=current_tick,
        current_tick=current_tick,
        longevity=longevity,
    )
