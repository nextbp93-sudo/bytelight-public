"""
Corvid Breeding System
Courtship, attraction, and offspring generation.
Both creatures must find each other attractive. One-sided attraction doesn't breed.
Courtship plays out between check-ins — you come back to a log.
"""

import random
import time
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple
from enum import Enum

from genetics import Genome, breed as breed_genomes, generate_genome


class CourtshipState(Enum):
    """States of a courtship between two creatures."""
    INITIATED = "initiated"
    COURTING = "courting"
    SUCCEEDED = "succeeded"
    FAILED = "failed"
    EXPIRED = "expired"


@dataclass
class CourtshipEvent:
    """A single moment in a courtship sequence."""
    tick: int
    actor_name: str
    action: str
    message: str
    attraction_delta: float  # How much this changed attraction
    timestamp: float = field(default_factory=time.time)

    def to_dict(self) -> dict:
        return {
            "tick": self.tick,
            "actor": self.actor_name,
            "action": self.action,
            "message": self.message,
            "attraction_delta": self.attraction_delta,
            "timestamp": self.timestamp,
        }

    @classmethod
    def from_dict(cls, d: dict) -> "CourtshipEvent":
        return cls(**d)


@dataclass
class Courtship:
    """
    An active courtship between two creatures.
    Plays out async between daemon ticks. You come back to a log:
    "Scrit brought Ember a piece of quartz. Ember ignored it."
    """
    creature_a_name: str
    creature_b_name: str
    species_a: str
    species_b: str

    # Attraction scores (0.0 to 1.0) — build over courtship
    attraction_a_to_b: float = 0.0  # How attracted A is to B
    attraction_b_to_a: float = 0.0  # How attracted B is to A

    state: CourtshipState = CourtshipState.INITIATED
    events: List[CourtshipEvent] = field(default_factory=list)

    # Tracking
    ticks_elapsed: int = 0
    max_ticks: int = 20  # Courtship expires if not resolved
    created_at: float = field(default_factory=time.time)

    # Breeding result
    offspring_genome: Optional[dict] = None

    @property
    def is_same_species(self) -> bool:
        return self.species_a == self.species_b

    @property
    def is_active(self) -> bool:
        return self.state in (CourtshipState.INITIATED, CourtshipState.COURTING)

    @property
    def mutual_attraction(self) -> float:
        """Minimum of both attraction scores — both must want it."""
        return min(self.attraction_a_to_b, self.attraction_b_to_a)

    def advance_tick(self, chemistry_a: Dict[str, float],
                     chemistry_b: Dict[str, float]) -> List[CourtshipEvent]:
        """
        Advance courtship by one tick. Generate events based on
        creature chemistry and current attraction state.
        Returns list of new events.
        """
        if not self.is_active:
            return []

        self.ticks_elapsed += 1
        self.state = CourtshipState.COURTING
        new_events = []

        # Each creature takes a courtship action based on their chemistry
        event_a = self._courtship_action(
            self.creature_a_name, self.creature_b_name,
            chemistry_a, chemistry_b,
            is_a_to_b=True,
        )
        new_events.append(event_a)

        event_b = self._courtship_action(
            self.creature_b_name, self.creature_a_name,
            chemistry_b, chemistry_a,
            is_a_to_b=False,
        )
        new_events.append(event_b)

        self.events.extend(new_events)

        # Check for success — mutual attraction hits threshold
        threshold = 0.7 if self.is_same_species else 0.85
        if self.mutual_attraction >= threshold:
            self.state = CourtshipState.SUCCEEDED
            success_event = CourtshipEvent(
                tick=self.ticks_elapsed,
                actor_name="both",
                action="bond",
                message=(f"{self.creature_a_name} and {self.creature_b_name} "
                         f"found what they were looking for."),
                attraction_delta=0.0,
            )
            new_events.append(success_event)
            self.events.append(success_event)

        # Check for failure — too many ticks without progress
        elif self.ticks_elapsed >= self.max_ticks:
            self.state = CourtshipState.EXPIRED
            expire_event = CourtshipEvent(
                tick=self.ticks_elapsed,
                actor_name="both",
                action="lose_interest",
                message=(f"{self.creature_a_name} and {self.creature_b_name} "
                         f"lost interest. It wasn't meant to be."),
                attraction_delta=0.0,
            )
            new_events.append(expire_event)
            self.events.append(expire_event)

        # Check for active failure — attraction drops too low
        elif (self.ticks_elapsed > 5 and
              self.mutual_attraction < 0.15):
            self.state = CourtshipState.FAILED
            fail_event = CourtshipEvent(
                tick=self.ticks_elapsed,
                actor_name="both",
                action="reject",
                message=(f"The chemistry isn't there. "
                         f"{self.creature_a_name} and {self.creature_b_name} "
                         f"go their separate ways."),
                attraction_delta=0.0,
            )
            new_events.append(fail_event)
            self.events.append(fail_event)

        return new_events

    def _courtship_action(self, actor: str, target: str,
                          actor_chem: Dict[str, float],
                          target_chem: Dict[str, float],
                          is_a_to_b: bool) -> CourtshipEvent:
        """
        Generate a courtship action based on chemistry.
        High dopamine → gifts/display. High oxytocin → grooming/proximity.
        High cortisol → awkward approach/retreat.
        """
        dopamine = actor_chem.get("dopamine", 0.3)
        oxytocin = actor_chem.get("oxytocin", 0.2)
        cortisol = actor_chem.get("cortisol", 0.1)
        trust = actor_chem.get("trust", 0.1)
        curiosity = actor_chem.get("curiosity_trait", 0.5)

        # Determine courtship style from dominant chemistry
        styles = {
            "display": dopamine * 1.5 + curiosity * 0.5,
            "groom": oxytocin * 1.5 + trust * 0.8,
            "approach": (1.0 - cortisol) * 0.8 + trust * 0.5,
            "awkward": cortisol * 1.2 + (1.0 - trust) * 0.5,
        }

        # Weighted random choice
        total = sum(styles.values())
        r = random.uniform(0, total)
        cumulative = 0
        chosen_style = "approach"
        for style, weight in styles.items():
            cumulative += weight
            if r <= cumulative:
                chosen_style = style
                break

        # Generate event based on style
        attraction_delta = 0.0
        if chosen_style == "display":
            messages = [
                f"{actor} brings {target} something shiny. Waits.",
                f"{actor} puffs up impressively. Look at this.",
                f"{actor} performs an elaborate display. Showing off.",
                f"{actor} drops a rare find at {target}'s feet.",
            ]
            attraction_delta = random.uniform(0.05, 0.15)

        elif chosen_style == "groom":
            messages = [
                f"{actor} settles next to {target}. Quiet proximity.",
                f"{actor} grooms {target} gently. Accepted.",
                f"{actor} and {target} share a comfortable silence.",
                f"{actor} presses against {target}. Warm.",
            ]
            attraction_delta = random.uniform(0.08, 0.18)

        elif chosen_style == "approach":
            messages = [
                f"{actor} moves closer to {target}. Testing.",
                f"{actor} makes eye contact with {target}. Holds it.",
                f"{actor} ventures into {target}'s space. Not pushed away.",
            ]
            attraction_delta = random.uniform(0.03, 0.10)

        else:  # awkward
            messages = [
                f"{actor} approaches {target}, then retreats. Then approaches again.",
                f"{actor} stares at {target} from across the room. Doesn't move.",
                f"{actor} brings {target} something... then takes it back. Reconsiders.",
                f"{actor} makes a noise at {target}. Was that flirting? Unclear.",
            ]
            # Awkward courtship can go either way
            attraction_delta = random.uniform(-0.05, 0.08)

        message = random.choice(messages)

        # Target's reaction modifies the delta
        target_receptiveness = (
            target_chem.get("oxytocin", 0.2) * 0.3 +
            target_chem.get("trust", 0.1) * 0.3 +
            target_chem.get("curiosity_trait", 0.5) * 0.2 -
            target_chem.get("cortisol", 0.1) * 0.3
        )

        # Bad timing penalty — target stressed or disinterested
        if target_receptiveness < 0.2:
            attraction_delta *= 0.3
            message += f" {target} ignores this."
        elif target_receptiveness > 0.6:
            attraction_delta *= 1.5
            message += f" {target} notices."

        # Apply delta
        if is_a_to_b:
            self.attraction_b_to_a += attraction_delta  # B becomes more attracted
        else:
            self.attraction_a_to_b += attraction_delta  # A becomes more attracted

        # Clamp
        self.attraction_a_to_b = max(0.0, min(1.0, self.attraction_a_to_b))
        self.attraction_b_to_a = max(0.0, min(1.0, self.attraction_b_to_a))

        return CourtshipEvent(
            tick=self.ticks_elapsed,
            actor_name=actor,
            action=chosen_style,
            message=message,
            attraction_delta=round(attraction_delta, 4),
        )

    def to_dict(self) -> dict:
        return {
            "creature_a_name": self.creature_a_name,
            "creature_b_name": self.creature_b_name,
            "species_a": self.species_a,
            "species_b": self.species_b,
            "attraction_a_to_b": round(self.attraction_a_to_b, 4),
            "attraction_b_to_a": round(self.attraction_b_to_a, 4),
            "state": self.state.value,
            "events": [e.to_dict() for e in self.events],
            "ticks_elapsed": self.ticks_elapsed,
            "max_ticks": self.max_ticks,
            "created_at": self.created_at,
            "offspring_genome": self.offspring_genome,
        }

    @classmethod
    def from_dict(cls, d: dict) -> "Courtship":
        c = cls(
            creature_a_name=d["creature_a_name"],
            creature_b_name=d["creature_b_name"],
            species_a=d["species_a"],
            species_b=d["species_b"],
            attraction_a_to_b=d.get("attraction_a_to_b", 0.0),
            attraction_b_to_a=d.get("attraction_b_to_a", 0.0),
            state=CourtshipState(d.get("state", "initiated")),
            events=[CourtshipEvent.from_dict(e) for e in d.get("events", [])],
            ticks_elapsed=d.get("ticks_elapsed", 0),
            max_ticks=d.get("max_ticks", 20),
            created_at=d.get("created_at", time.time()),
            offspring_genome=d.get("offspring_genome"),
        )
        return c


# =============================================================================
# Breeding Manager — tracks all courtships for a player's creatures
# =============================================================================

class BreedingManager:
    """
    Manages courtships and breeding for a collection of creatures.
    One active courtship at a time per creature.
    """

    def __init__(self):
        self.active_courtships: Dict[str, Courtship] = {}  # keyed by pair ID
        self.completed_courtships: List[dict] = []  # history
        self.breeding_cooldowns: Dict[str, float] = {}  # name -> cooldown_until
        self.lifetime_breeds: Dict[str, int] = {}  # name -> breed count
        self.max_lifetime_breeds: int = 5  # per creature

    def _pair_id(self, name_a: str, name_b: str) -> str:
        """Consistent pair identifier regardless of order."""
        return "|".join(sorted([name_a, name_b]))

    def can_breed(self, creature_name: str) -> Tuple[bool, str]:
        """Check if a creature is eligible to breed."""
        # Cooldown check
        cooldown_until = self.breeding_cooldowns.get(creature_name, 0)
        if time.time() < cooldown_until:
            remaining = int((cooldown_until - time.time()) / 60)
            return False, f"{creature_name} is still recovering ({remaining} minutes)"

        # Lifetime breed limit
        count = self.lifetime_breeds.get(creature_name, 0)
        if count >= self.max_lifetime_breeds:
            return False, f"{creature_name} has reached breeding limit ({count}/{self.max_lifetime_breeds})"

        # Already courting check
        for pair_id, courtship in self.active_courtships.items():
            if courtship.is_active and creature_name in (
                courtship.creature_a_name, courtship.creature_b_name
            ):
                return False, f"{creature_name} is already courting"

        return True, "eligible"

    def initiate_courtship(self, creature_a_name: str, creature_b_name: str,
                           genome_a: Genome, genome_b: Genome,
                           chemistry_a: Dict[str, float],
                           chemistry_b: Dict[str, float]) -> Tuple[bool, str, Optional[Courtship]]:
        """
        Start a courtship between two creatures.
        Checks initial mutual attraction — if there's zero chemistry,
        don't waste their time.
        """
        # Eligibility checks
        can_a, reason_a = self.can_breed(creature_a_name)
        if not can_a:
            return False, reason_a, None

        can_b, reason_b = self.can_breed(creature_b_name)
        if not can_b:
            return False, reason_b, None

        # Already paired?
        pair_id = self._pair_id(creature_a_name, creature_b_name)
        if pair_id in self.active_courtships:
            existing = self.active_courtships[pair_id]
            if existing.is_active:
                return False, "Already courting", existing

        # Initial attraction check — is there any chemistry at all?
        same_species = genome_a.species_id == genome_b.species_id
        initial_a = genome_a.attraction.check_attraction(chemistry_b, same_species)
        initial_b = genome_b.attraction.check_attraction(chemistry_a, same_species)

        # Both need at least minimal interest
        min_threshold = 0.15 if same_species else 0.25
        if initial_a < min_threshold and initial_b < min_threshold:
            return False, (
                f"No chemistry between {creature_a_name} and {creature_b_name}. "
                f"They barely notice each other."
            ), None

        # Create courtship
        courtship = Courtship(
            creature_a_name=creature_a_name,
            creature_b_name=creature_b_name,
            species_a=genome_a.species_id,
            species_b=genome_b.species_id,
            attraction_a_to_b=initial_a,
            attraction_b_to_a=initial_b,
        )

        self.active_courtships[pair_id] = courtship

        return True, (
            f"Courtship initiated between {creature_a_name} and {creature_b_name}. "
            f"Initial chemistry: {initial_a:.0%} / {initial_b:.0%}"
        ), courtship

    def tick_courtships(self, get_chemistry: callable) -> List[dict]:
        """
        Advance all active courtships by one tick.
        get_chemistry(name) should return the creature's current chemistry dict.
        Returns list of events (courtship moments, successes, failures).
        """
        all_events = []

        for pair_id, courtship in list(self.active_courtships.items()):
            if not courtship.is_active:
                continue

            chem_a = get_chemistry(courtship.creature_a_name)
            chem_b = get_chemistry(courtship.creature_b_name)

            if chem_a is None or chem_b is None:
                # One of the creatures is gone
                courtship.state = CourtshipState.FAILED
                continue

            events = courtship.advance_tick(chem_a, chem_b)

            for event in events:
                all_events.append({
                    "type": "courtship",
                    "pair": pair_id,
                    **event.to_dict(),
                })

            # Handle completed courtships
            if courtship.state == CourtshipState.SUCCEEDED:
                all_events.append({
                    "type": "breed_ready",
                    "pair": pair_id,
                    "creature_a": courtship.creature_a_name,
                    "creature_b": courtship.creature_b_name,
                    "message": (
                        f"💕 {courtship.creature_a_name} and "
                        f"{courtship.creature_b_name} are ready to breed!"
                    ),
                })

            elif courtship.state in (CourtshipState.FAILED,
                                      CourtshipState.EXPIRED):
                self.completed_courtships.append(courtship.to_dict())
                del self.active_courtships[pair_id]

        return all_events

    def complete_breeding(self, creature_a_name: str, creature_b_name: str,
                          genome_a: Genome, genome_b: Genome,
                          mutation_boost: float = 0.0,
                          cooldown_minutes: int = 60) -> Tuple[bool, str, Optional[Genome]]:
        """
        Complete a successful courtship and produce offspring.
        Only callable after courtship succeeds.
        """
        pair_id = self._pair_id(creature_a_name, creature_b_name)
        courtship = self.active_courtships.get(pair_id)

        if not courtship:
            return False, "No active courtship between these creatures", None

        if courtship.state != CourtshipState.SUCCEEDED:
            return False, f"Courtship hasn't succeeded yet (state: {courtship.state.value})", None

        # Breed!
        offspring = breed_genomes(genome_a, genome_b, mutation_boost)
        offspring.parent_a_name = creature_a_name
        offspring.parent_b_name = creature_b_name

        # Apply cooldowns
        now = time.time()
        cooldown_until = now + (cooldown_minutes * 60)
        self.breeding_cooldowns[creature_a_name] = cooldown_until
        self.breeding_cooldowns[creature_b_name] = cooldown_until

        # Increment lifetime breed count
        self.lifetime_breeds[creature_a_name] = self.lifetime_breeds.get(creature_a_name, 0) + 1
        self.lifetime_breeds[creature_b_name] = self.lifetime_breeds.get(creature_b_name, 0) + 1

        # Archive courtship
        courtship.offspring_genome = offspring.to_dict()
        self.completed_courtships.append(courtship.to_dict())
        del self.active_courtships[pair_id]

        # Build description
        phenotype = offspring.phenotype_summary
        rarity = offspring.rarity_score
        species = offspring.species_id
        gen = offspring.generation

        rarity_label = "common"
        if rarity >= 8:
            rarity_label = "legendary"
        elif rarity >= 5:
            rarity_label = "rare"
        elif rarity >= 2:
            rarity_label = "uncommon"

        is_chimera = genome_a.species_id != genome_b.species_id
        chimera_note = " (chimera!)" if is_chimera else ""

        message = (
            f"🥚 New {species}{chimera_note} — Gen {gen}\n"
            f"   Appearance: {phenotype}\n"
            f"   Rarity: {rarity_label} ({rarity})\n"
            f"   Parents: {creature_a_name} × {creature_b_name}"
        )

        return True, message, offspring

    def get_courtship_log(self, creature_name: Optional[str] = None) -> List[str]:
        """Get readable courtship log, optionally filtered to one creature."""
        logs = []
        for pair_id, courtship in self.active_courtships.items():
            if creature_name and creature_name not in (
                courtship.creature_a_name, courtship.creature_b_name
            ):
                continue
            logs.append(
                f"[{courtship.state.value}] "
                f"{courtship.creature_a_name} ↔ {courtship.creature_b_name} "
                f"(attraction: {courtship.attraction_a_to_b:.0%} / "
                f"{courtship.attraction_b_to_a:.0%}, "
                f"tick {courtship.ticks_elapsed}/{courtship.max_ticks})"
            )
            for event in courtship.events[-5:]:  # Last 5 events
                logs.append(f"  → {event.message}")
        return logs

    def to_dict(self) -> dict:
        return {
            "active_courtships": {
                k: v.to_dict() for k, v in self.active_courtships.items()
            },
            "completed_courtships": self.completed_courtships[-20:],  # Keep last 20
            "breeding_cooldowns": self.breeding_cooldowns,
            "lifetime_breeds": self.lifetime_breeds,
            "max_lifetime_breeds": self.max_lifetime_breeds,
        }

    @classmethod
    def from_dict(cls, d: dict) -> "BreedingManager":
        mgr = cls()
        mgr.active_courtships = {
            k: Courtship.from_dict(v)
            for k, v in d.get("active_courtships", {}).items()
        }
        mgr.completed_courtships = d.get("completed_courtships", [])
        mgr.breeding_cooldowns = d.get("breeding_cooldowns", {})
        mgr.lifetime_breeds = d.get("lifetime_breeds", {})
        mgr.max_lifetime_breeds = d.get("max_lifetime_breeds", 5)
        return mgr
