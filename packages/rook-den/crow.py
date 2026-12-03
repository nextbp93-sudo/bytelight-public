"""
The Creature
Ties together biochemistry, brain, and collection into a living thing.
Species defines personality. Engine defines behavior.
"""

import json
import time
import os
from datetime import datetime
from typing import Dict, Optional, Tuple, List

from biochem import BiochemSystem
from brain import CrowBrain, ACTIONS
from collection import Collection
from behaviors import (
    get_behavior, get_behavior_summary, check_milestones,
    get_portrait_enhanced, get_trust_tier
)
from unlocks import UnlockManager, get_unlock_variant

# Try to load species — graceful fallback if not available
try:
    from creatures import SPECIES_REGISTRY
except ImportError:
    SPECIES_REGISTRY = {}


class Crow:
    """A small, sharp, emergent creature."""

    def __init__(self, name: str = "unnamed", state_dir: str = None,
                 species_id: str = None):
        self.name = name
        self.species_id = species_id
        self.species = SPECIES_REGISTRY.get(species_id) if species_id else None
        self.biochem = BiochemSystem()
        self.brain = CrowBrain()
        self.collection = Collection()

        # Apply species starting chemistry if available
        if self.species:
            for chem_name, level in self.species.starting_chemistry.items():
                if chem_name in self.biochem.chemicals:
                    self.biochem.chemicals[chem_name].level = level
            # Use species word/object pools
            if self.species.shiny_words:
                self.collection.shiny_words = self.species.shiny_words
            if self.species.found_objects:
                self.collection.found_objects = self.species.found_objects

        self.birth_time: float = time.time()
        self.total_interactions: int = 0
        self.last_interaction_time: float = time.time()
        self.last_tick_time: float = time.time()
        self.is_sleeping: bool = False
        self.current_action: str = "explore"
        self.den_mood: str = "seasonal"
        self.den_events: List[Dict] = []
        self.last_den_event_time: float = 0.0
        self.action_history: List[Dict] = []  # recent actions for context

        # Behavioral texture
        self.fired_milestones: List[str] = []  # trust milestones already triggered
        self.previous_trust: float = 0.1  # for milestone detection
        self.unlock_manager = UnlockManager()

        # State persistence
        self.state_dir = state_dir or os.environ.get("CORVID_STATE_DIR") or os.path.join(
            os.path.dirname(__file__), "state"
        )
        os.makedirs(self.state_dir, exist_ok=True)

    def tick(self, n_ticks: int = 1) -> List[Dict]:
        """
        Advance time. Called periodically by the daemon.
        Returns a list of events that happened.
        """
        events = []
        now = time.time()
        hour = datetime.now().hour + datetime.now().minute / 60.0
        trust_floor = self.biochem.chemicals["trust"].level

        for _ in range(n_ticks):
            # Advance biochemistry
            self.biochem.tick(dt=1.0, hour_of_day=hour)

            # If sleeping, recovery happens
            if self.is_sleeping:
                self.biochem.chemicals["fatigue"].adjust(-0.02)
                self.biochem.chemicals["glucose"].adjust(0.005)
                # Wake up if rested enough or stimulated
                if self.biochem.chemicals["fatigue"].level < 0.15:
                    self.is_sleeping = False
                    events.append({
                        "type": "wake",
                        "message": f"{self.name} wakes up, ruffling feathers."
                    })

            # Decay collection sparkle and check for treasured promotions
            self.collection.decay_sparkle()
            self.collection.check_treasured()

            # Time since last interaction affects loneliness
            minutes_alone = (now - self.last_interaction_time) / 60.0
            if minutes_alone > 30:
                self.biochem.chemicals["loneliness"].adjust(0.002)
                self.biochem.chemicals["boredom"].adjust(0.002)

            self.biochem.apply_passive_welfare_limits(trust_floor)

        # Autonomous action (if not sleeping)
        if not self.is_sleeping:
            action, probs = self.brain.decide(
                self.biochem.get_state(), "tick"
            )
            event = self._execute_action(action)
            if event:
                events.append(event)

        self.last_tick_time = now
        return events

    def interact(self, stimulus: str) -> Dict:
        """
        Receive interaction from a human or companion.
        Returns event describing what happened.
        """
        now = time.time()

        # Wake up if sleeping and poked
        if self.is_sleeping and stimulus in ("poke", "feed", "play"):
            self.is_sleeping = False
            self.biochem.chemicals["adrenaline"].adjust(0.15)

        # Record pre-interaction state for reward calculation
        pre_state = self._wellbeing_score()

        # Apply stimulus to chemistry
        self.biochem.apply_stimulus(stimulus)

        # Brain decides reaction
        action, probs = self.brain.decide(
            self.biochem.get_state(), stimulus
        )

        # Execute the action
        event = self._execute_action(action)
        event["stimulus"] = stimulus
        event["mood"] = self.biochem.get_mood_summary()

        # Calculate reward for learning
        post_state = self._wellbeing_score()
        reward = post_state - pre_state
        self.brain.learn(reward)

        # Update interaction tracking
        self.total_interactions += 1
        self.last_interaction_time = now

        # Behavioral texture
        drives = self.biochem.get_drive_state()
        event["behavior"] = get_behavior(drives, event["mood"], self.name)
        event["trust_tier"] = get_trust_tier(drives.get("trust", 0.5))["name"]

        # Trust milestone detection
        current_trust = drives.get("trust", 0.5)
        new_milestones = check_milestones(current_trust, self.previous_trust, self.fired_milestones, self.name)
        if new_milestones:
            event["milestones"] = new_milestones
            for m in new_milestones:
                self.fired_milestones.append(m["milestone"])
        self.previous_trust = current_trust

        # Check personality unlocks
        new_unlocks = self.unlock_manager.check_unlocks(self.biochem.get_state())
        if new_unlocks:
            event["unlocks"] = new_unlocks

        # Add to history
        self.action_history.append({
            "time": now,
            "stimulus": stimulus,
            "action": action,
            "mood": event["mood"],
            "behavior": event.get("behavior", ""),
        })
        # Keep only recent history
        if len(self.action_history) > 50:
            self.action_history = self.action_history[-50:]

        return event

    def receive_gift(self, content: str, giver: str = "human") -> Dict:
        """
        Someone gives the crow a gift. It decides how to react
        based on current chemistry — trust, stress, curiosity.
        """
        mood = self.biochem.get_mood_summary()
        chem_state = self.biochem.get_state()
        trust = self.biochem.chemicals["trust"].level
        stress = self.biochem.chemicals["cortisol"].level
        curiosity = self.biochem.chemicals["curiosity_trait"].level

        # Decide whether to accept based on chemistry
        accept_chance = 0.5 + (trust * 0.3) + (curiosity * 0.2) - (stress * 0.3)
        accept_chance = max(0.1, min(0.95, accept_chance))

        import random
        accepted = random.random() < accept_chance

        if accepted:
            trinket = self.collection.receive_gift(content, giver, mood, chem_state)
            if trinket is None:
                # Already has it
                return {
                    "type": "gift_response",
                    "accepted": False,
                    "message": f"{self.name} already has one of those. Looks at you like you should have known.",
                    "mood": mood,
                }
            self.biochem.apply_stimulus("receive_gift")
            self.total_interactions += 1
            self.last_interaction_time = time.time()

            # Reaction varies by trust level
            if trust > 0.6:
                msg = f'{self.name} takes "{content}" carefully and tucks it into the nest. Looks at you. Looks away. That was a thank you.'
            elif trust > 0.3:
                msg = f'{self.name} eyes "{content}" for a long moment, then snatches it and retreats to the nest. Acceptable.'
            else:
                msg = f'{self.name} grabs "{content}" and flies to the highest perch. It\'s mine now. Don\'t expect gratitude.'
            return {
                "type": "gift_response",
                "accepted": True,
                "trinket": content,
                "message": msg,
                "mood": self.biochem.get_mood_summary(),
            }
        else:
            self.biochem.apply_stimulus("gift_declined")
            self.total_interactions += 1
            self.last_interaction_time = time.time()

            if stress > 0.6:
                msg = f'{self.name} flinches away from "{content}". Not now.'
            else:
                msg = f'{self.name} inspects "{content}" and pushes it back toward you. Not shiny enough.'
            return {
                "type": "gift_response",
                "accepted": False,
                "message": msg,
                "mood": self.biochem.get_mood_summary(),
            }

    def propose_trade(self, offered_content: str, giver: str = "human") -> Dict:
        """
        Someone offers to trade. Scrit picks something from his collection
        and decides whether the swap is worth it.
        """
        mood = self.biochem.get_mood_summary()
        chem_state = self.biochem.get_state()
        trust = self.biochem.chemicals["trust"].level
        stress = self.biochem.chemicals["cortisol"].level
        curiosity = self.biochem.chemicals["curiosity_trait"].level

        # Pick what he might offer in return
        his_offering = self.collection.pick_trade_offering()
        if his_offering is None:
            return {
                "type": "trade_response",
                "accepted": False,
                "message": f"{self.name} has nothing to trade. The nest is empty.",
                "mood": mood,
            }

        # Already have the offered thing?
        if offered_content in self.collection._collected_content:
            return {
                "type": "trade_response",
                "accepted": False,
                "his_offering": his_offering.content,
                "message": (
                    f'{self.name} looks at "{offered_content}" and then at '
                    f'"{his_offering.content}" in the nest. '
                    f'Already has one. Pushes yours back.'
                ),
                "mood": mood,
            }

        # Evaluate the trade
        accepted = self.collection.evaluate_trade(
            offered_content, his_offering, trust, curiosity, stress
        )

        if accepted:
            traded_trinket = self.collection.execute_trade(
                offered_content, his_offering, mood, chem_state
            )
            self.biochem.apply_stimulus("receive_gift")  # excitement of new acquisition
            self.biochem.chemicals["dopamine"].adjust(0.1)  # extra dopamine for novelty
            self.total_interactions += 1
            self.last_interaction_time = time.time()

            # Response varies by what he gave up
            if his_offering.treasured:
                msg = (
                    f'{self.name} stares at "{his_offering.content}" for a long moment. '
                    f'Then at "{offered_content}". Then back. '
                    f'Slowly pushes "{his_offering.content}" toward you and takes '
                    f'"{offered_content}" with both feet. That cost something.'
                )
            elif his_offering.effective_value > 0.8:
                msg = (
                    f'{self.name} hesitates — "{his_offering.content}" was a good one. '
                    f'But "{offered_content}" catches the light differently. '
                    f'Snatches yours, releases its own. Fair trade.'
                )
            else:
                msg = (
                    f'{self.name} drops "{his_offering.content}" and grabs '
                    f'"{offered_content}" in the same motion. '
                    f'Upgrade.'
                )

            return {
                "type": "trade_response",
                "accepted": True,
                "you_get": his_offering.content,
                "scrit_gets": offered_content,
                "was_treasured": his_offering.treasured,
                "message": msg,
                "mood": self.biochem.get_mood_summary(),
            }
        else:
            self.biochem.chemicals["wariness"].adjust(0.01)
            self.total_interactions += 1
            self.last_interaction_time = time.time()

            # Rejection messages
            if his_offering.treasured:
                msg = (
                    f'{self.name} clutches "{his_offering.content}" tighter. '
                    f'Looks at "{offered_content}". No. Not for that.'
                )
            elif stress > 0.5:
                msg = (
                    f'{self.name} flattens its feathers. Not in the mood for deals.'
                )
            else:
                msg = (
                    f'{self.name} considers "{offered_content}" against '
                    f'"{his_offering.content}". Pushes yours back. '
                    f'Try again with something shinier.'
                )

            return {
                "type": "trade_response",
                "accepted": False,
                "his_offering": his_offering.content,
                "your_offering": offered_content,
                "message": msg,
                "mood": self.biochem.get_mood_summary(),
            }

    def play_specific(self, play_type: str = "chase") -> Dict:
        """
        Specific play interactions. Different types hit different chemistry.
        Returns event dict.
        """
        import random
        now = time.time()

        # Wake up if sleeping
        if self.is_sleeping:
            self.is_sleeping = False
            self.biochem.chemicals["adrenaline"].adjust(0.1)

        pre_state = self._wellbeing_score()

        play_effects = {
            "chase": {
                "chems": [("dopamine", 0.25), ("boredom", -0.35), ("loneliness", -0.15),
                          ("glucose", -0.08), ("fatigue", 0.08), ("adrenaline", 0.1)],
                "messages_high_trust": [
                    f"{self.name} LAUNCHES off the bookshelf. You're it.",
                    f"{self.name} zigzags across the room at maximum velocity. Feathers everywhere.",
                    f"{self.name} lets you almost catch it, then dodges at the last second. Smug.",
                ],
                "messages_low_trust": [
                    f"{self.name} darts away. Was that play or escape? Even it isn't sure.",
                    f"{self.name} keeps distance but keeps looking back. Daring you to try again.",
                ],
            },
            "puzzle": {
                "chems": [("dopamine", 0.15), ("curiosity_trait", 0.03), ("boredom", -0.4),
                          ("glucose", -0.03), ("serotonin", 0.05)],
                "messages_high_trust": [
                    f"{self.name} studies the puzzle, head tilting rapidly. Solves it. Looks disappointed it's over.",
                    f"{self.name} picks at the problem, tries three approaches, finds the pattern. Satisfied click.",
                    f"{self.name} gets stuck, caws in frustration, then figures it out. Won't admit it was hard.",
                ],
                "messages_low_trust": [
                    f"{self.name} watches the puzzle from a distance. Solves it mentally but won't participate. Pride.",
                    f"{self.name} interacts with the puzzle only when you look away.",
                ],
            },
            "tug": {
                "chems": [("dopamine", 0.2), ("boredom", -0.3), ("loneliness", -0.2),
                          ("oxytocin", 0.1), ("trust", 0.004), ("fatigue", 0.06),
                          ("glucose", -0.05)],
                "messages_high_trust": [
                    f"{self.name} grabs one end and PULLS. This is serious competition.",
                    f"{self.name} braces its feet and leans back. You will not win this.",
                    f"{self.name} lets go suddenly. You stumble. It cackles. (Crows can cackle.)",
                ],
                "messages_low_trust": [
                    f"{self.name} grabs the other end cautiously. Tugs once. Lets go. Tests you.",
                    f"{self.name} considers the game. Joins reluctantly. Doesn't hate it.",
                ],
            },
            "hide": {
                "chems": [("dopamine", 0.15), ("curiosity_trait", 0.02), ("boredom", -0.3),
                          ("loneliness", -0.1), ("serotonin", 0.05), ("wariness", -0.01)],
                "messages_high_trust": [
                    f"{self.name} vanishes behind the books. You find it by the smugness radiating from the shelf.",
                    f"{self.name} hides something under a wing. Waits for you to find it. This could take a while.",
                    f"{self.name} is gone. Completely gone. You check everywhere. It was on your head.",
                ],
                "messages_low_trust": [
                    f"{self.name} hides, but keeps one eye visible. Wants to be found. Won't admit it.",
                    f"{self.name} tucks into a shadow. Watches you search. Almost comes out. Not yet.",
                ],
            },
            "wrestle": {
                "chems": [("dopamine", 0.25), ("adrenaline", 0.15), ("boredom", -0.35),
                          ("loneliness", -0.2), ("oxytocin", 0.08), ("trust", 0.005),
                          ("fatigue", 0.1), ("glucose", -0.08)],
                "messages_high_trust": [
                    f"{self.name} pins your finger under one foot. Victorious. Tiny.",
                    f"{self.name} flaps directly at your face, grabs your hair, and declares dominance.",
                    f"{self.name} grapples with your hand like it's a mortal enemy. Bites, then grooms the same spot.",
                ],
                "messages_low_trust": [
                    f"{self.name} mock-strikes and retreats. Testing boundaries. Not angry — playing rough.",
                    f"{self.name} nips at your hand and backs off. Watching your reaction closely.",
                ],
            },
        }

        if play_type not in play_effects:
            play_type = random.choice(list(play_effects.keys()))

        effects = play_effects[play_type]

        # Apply chemistry
        for chem_name, amount in effects["chems"]:
            if chem_name in self.biochem.chemicals:
                self.biochem.chemicals[chem_name].adjust(amount)

        # Pick message based on trust
        trust = self.biochem.chemicals["trust"].level
        if trust > 0.4:
            msg = random.choice(effects["messages_high_trust"])
        else:
            msg = random.choice(effects["messages_low_trust"])

        # Brain decision for reward learning
        action, _ = self.brain.decide(self.biochem.get_state(), "play")
        post_state = self._wellbeing_score()
        reward = post_state - pre_state
        self.brain.learn(reward)

        self.total_interactions += 1
        self.last_interaction_time = now

        self.action_history.append({
            "time": now,
            "stimulus": f"play_{play_type}",
            "action": action,
            "mood": self.biochem.get_mood_summary(),
        })
        if len(self.action_history) > 50:
            self.action_history = self.action_history[-50:]

        event = {
            "type": "play",
            "play_type": play_type,
            "message": msg,
            "mood": self.biochem.get_mood_summary(),
            "stimulus": f"play_{play_type}",
        }
        return event

    def _execute_action(self, action: str) -> Dict:
        """Execute an action and return the event."""
        event = {
            "type": "action",
            "action": action,
            "time": time.time(),
        }

        if action == "approach":
            event["message"] = self._approach_message()

        elif action == "explore":
            event["message"] = self._explore_message()

        elif action == "collect":
            mood = self.biochem.get_mood_summary()
            chem_state = self.biochem.get_state()
            trinket = self.collection.do_collect(mood, chem_state)
            if trinket:
                self.biochem.chemicals["dopamine"].adjust(0.08)
                self.biochem.chemicals["curiosity_trait"].adjust(0.001)
                event["message"] = f"{self.name} found something: \"{trinket.content}\""
                event["trinket"] = trinket.content
                event["mood_when_found"] = mood
            else:
                event["message"] = f"{self.name} searches but nothing catches the eye."

        elif action == "gift":
            trinket = self.collection.pick_gift()
            if trinket:
                event["message"] = (
                    f"{self.name} drops something at your feet and stares: "
                    f"\"{trinket.content}\""
                )
                event["trinket"] = trinket.content
                event["is_gift"] = True
            else:
                event["message"] = f"{self.name} looks at you like it wants to give you something, but has nothing."
                event["action"] = "stare"

        elif action == "preen":
            self.biochem.chemicals["serotonin"].adjust(0.05)
            self.biochem.chemicals["fatigue"].adjust(-0.02)
            event["message"] = self._preen_message()

        elif action == "sleep":
            self.is_sleeping = True
            event["message"] = f"{self.name} tucks beak under wing and sleeps."
            event["type"] = "sleep"

        elif action == "caw":
            event["message"] = self._caw_message()

        elif action == "ignore":
            event["message"] = self._ignore_message()

        self.current_action = action
        return event

    def _wellbeing_score(self) -> float:
        """Calculate overall wellbeing from chemistry. Used for reward signal."""
        chems = self.biochem.chemicals
        score = (
            chems["serotonin"].level * 2.0
            + chems["dopamine"].level * 1.5
            + chems["oxytocin"].level * 1.5
            + chems["glucose"].level * 1.0
            - chems["cortisol"].level * 2.0
            - chems["hunger"].level * 1.5
            - chems["loneliness"].level * 1.0
            - chems["fatigue"].level * 0.8
        )
        return score

    # --- Message generators (personality shows here) ---

    def _approach_message(self) -> str:
        trust = self.biochem.chemicals["trust"].level
        if trust > 0.6:
            options = [
                f"{self.name} hops closer, head tilted.",
                f"{self.name} lands on your shoulder without asking.",
                f"{self.name} presses against your hand.",
            ]
        elif trust > 0.3:
            options = [
                f"{self.name} takes a few cautious steps closer.",
                f"{self.name} watches from a shorter distance than before.",
                f"{self.name} edges closer, one hop at a time.",
            ]
        else:
            options = [
                f"{self.name} glances your way but doesn't move.",
                f"{self.name} turns one eye toward you. Evaluating.",
                f"{self.name} acknowledges your existence. Barely.",
            ]
        import random
        return random.choice(options)

    def _explore_message(self) -> str:
        import random
        options = [
            f"{self.name} investigates a shadow in the corner.",
            f"{self.name} pecks at something on the ground.",
            f"{self.name} cocks its head at a sound only it can hear.",
            f"{self.name} hops along the bookshelf, examining spines.",
            f"{self.name} stares intently at nothing for an uncomfortable amount of time.",
            f"{self.name} flutters to a higher perch to survey the room.",
        ]
        return random.choice(options)

    def _preen_message(self) -> str:
        import random
        options = [
            f"{self.name} smooths its feathers methodically.",
            f"{self.name} settles into a comfortable spot and fluffs up.",
            f"{self.name} tucks in for a moment of peace.",
            f"{self.name} arranges wing feathers with precise attention.",
        ]
        return random.choice(options)

    def _caw_message(self) -> str:
        import random
        hunger = self.biochem.chemicals["hunger"].level
        loneliness = self.biochem.chemicals["loneliness"].level
        boredom = self.biochem.chemicals["boredom"].level

        if hunger > 0.6:
            options = [
                f"{self.name} caws sharply. Hungry.",
                f"{self.name} pecks at the ground pointedly. Feed me.",
            ]
        elif loneliness > 0.5:
            options = [
                f"{self.name} caws once, softly. Hey.",
                f"{self.name} makes a low rattling sound. Attention, please.",
            ]
        elif boredom > 0.5:
            options = [
                f"{self.name} caws and knocks something off a shelf.",
                f"{self.name} makes an obnoxious amount of noise for its size.",
            ]
        else:
            options = [
                f"{self.name} caws. No particular reason.",
                f"{self.name} announces its existence to the room.",
            ]
        return random.choice(options)

    def _ignore_message(self) -> str:
        import random
        wariness = self.biochem.chemicals["wariness"].level
        if wariness > 0.5:
            options = [
                f"{self.name} turns its back deliberately.",
                f"{self.name} finds a corner and faces the wall.",
            ]
        else:
            options = [
                f"{self.name} is very busy right now. With what? None of your business.",
                f"{self.name} pretends you don't exist. Unconvincingly.",
                f"{self.name} is ignoring you. It wants you to notice it ignoring you.",
            ]
        return random.choice(options)

    # --- Status ---

    def status(self) -> Dict:
        """Full status for display."""
        age_hours = (time.time() - self.birth_time) / 3600
        minutes_since = (time.time() - self.last_interaction_time) / 60

        drives = self.biochem.get_drive_state()
        mood = self.biochem.get_mood_summary()
        behavior_info = get_behavior_summary(drives, mood, self.name)

        return {
            "name": self.name,
            "age_hours": round(age_hours, 1),
            "mood": mood,
            "is_sleeping": self.is_sleeping,
            "current_action": self.current_action,
            "total_interactions": self.total_interactions,
            "minutes_since_interaction": round(minutes_since, 1),
            "drives": drives,
            "behavior": behavior_info["behavior"],
            "trust_tier": behavior_info["trust_tier"],
            "dominant_drive": behavior_info["dominant_drive"],
            "unlocks": self.unlock_manager.get_status(),
            "chemistry": self.biochem.get_state(),
            "collection_size": len(self.collection.trinkets),
            "nest": self.collection.nest_description(),
            "total_collected": self.collection.total_collected,
            "total_gifted": self.collection.total_gifted,
            "total_accepted": self.collection.total_accepted,
            "total_declined": self.collection.total_declined,
            "treasured_count": sum(1 for t in self.collection.trinkets if t.treasured),
        }

    def portrait(self) -> str:
        """Emoji/text portrait of current state."""
        mood = self.biochem.get_mood_summary()
        if self.is_sleeping:
            return f"🌙 {self.name} 💤 (sleeping)"

        if self.species:
            mood_emoji = self.species.get_mood_emoji(mood)
        else:
            mood_emoji = {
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
                "neutral": "🐦‍⬛",
            }.get(mood, "🐦‍⬛")

        return f"{mood_emoji} {self.name} — {mood}"

    # --- Persistence ---

    def to_state(self) -> Dict:
        """Return the complete serializable pet state.

        The web service uses this instead of the legacy JSON file. Keeping the
        format here means the original CLI file and the database preserve the
        same creature, brain, collection, and personality progress.
        """
        return {
            "name": self.name, "species_id": self.species_id,
            "birth_time": self.birth_time, "total_interactions": self.total_interactions,
            "last_interaction_time": self.last_interaction_time, "last_tick_time": self.last_tick_time,
            "is_sleeping": self.is_sleeping, "current_action": self.current_action, "den_mood": self.den_mood, "den_events": self.den_events[-12:], "last_den_event_time": self.last_den_event_time,
            "chemistry": self.biochem.get_state(), "brain_weights": self.brain.get_weights(),
            "collection": self.collection.get_inventory(), "total_collected": self.collection.total_collected,
            "total_gifted": self.collection.total_gifted, "total_accepted": self.collection.total_accepted,
            "total_declined": self.collection.total_declined,
            "preference_weights": self.collection.preference_weights, "age_ticks": self.biochem.age_ticks,
            "action_history": self.action_history[-50:], "fired_milestones": self.fired_milestones,
            "previous_trust": self.previous_trust, "unlocks": self.unlock_manager.save(),
            "saved_at": time.time(),
        }

    def load_state(self, state: Dict, catch_up: bool = False) -> None:
        """Restore a state produced by :meth:`to_state`."""
        self.name = state["name"]
        self.species_id = state.get("species_id")
        self.species = SPECIES_REGISTRY.get(self.species_id) if self.species_id else None
        if self.species:
            if self.species.shiny_words: self.collection.shiny_words = self.species.shiny_words
            if self.species.found_objects: self.collection.found_objects = self.species.found_objects
        self.birth_time = state["birth_time"]; self.total_interactions = state["total_interactions"]
        self.last_interaction_time = state["last_interaction_time"]; self.last_tick_time = state["last_tick_time"]
        self.is_sleeping = state.get("is_sleeping", False); self.current_action = state.get("current_action", "explore"); self.den_mood = state.get("den_mood", "seasonal"); self.den_events = state.get("den_events", []); self.last_den_event_time = state.get("last_den_event_time", 0.0)
        self.biochem.load_state(state["chemistry"]); self.brain.load_weights(state["brain_weights"])
        self.collection.load_inventory(state.get("collection", []))
        self.collection.total_collected = state.get("total_collected", 0)
        self.collection.total_gifted = state.get("total_gifted", 0)
        self.collection.total_accepted = state.get("total_accepted", 0)
        self.collection.total_declined = state.get("total_declined", 0)
        self.collection.preference_weights = state.get("preference_weights", {"found_word": 1.0, "found_object": 1.0, "overheard": 1.0})
        self.biochem.age_ticks = state.get("age_ticks", 0); self.action_history = state.get("action_history", [])
        self.fired_milestones = state.get("fired_milestones", [])
        self.previous_trust = state.get("previous_trust", self.biochem.chemicals["trust"].level)
        self.unlock_manager.load(state.get("unlocks", {}))
        if catch_up:
            elapsed_ticks = min(int((time.time() - state.get("saved_at", time.time())) / 60), 120)
            if elapsed_ticks > 0: self.tick(elapsed_ticks)

    def save(self):
        """Save full state to disk."""
        state = self.to_state()
        path = os.path.join(self.state_dir, "crow.json")
        with open(path, "w") as f:
            json.dump(state, f, indent=2)

    def load(self, catch_up: bool = True) -> bool:
        """Load state from disk. Returns True if loaded successfully.
        
        Args:
            catch_up: If True, simulate time passage since last save.
                      Set False when daemon is doing its own ticking.
        """
        path = os.path.join(self.state_dir, "crow.json")
        if not os.path.exists(path):
            return False

        try:
            with open(path) as f:
                state = json.load(f)

            self.load_state(state, catch_up=catch_up)

            return True
        except (json.JSONDecodeError, KeyError) as e:
            print(f"Error loading state: {e}")
            return False
