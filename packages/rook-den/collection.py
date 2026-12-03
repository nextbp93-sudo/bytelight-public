"""
Corvid Collection System
Crows collect shiny things. This one collects words, fragments,
patterns. Builds a nest of trinkets it found interesting.

Curated by chemistry, shaped by interaction, aged into treasure.
"""

import random
import time
from dataclasses import dataclass, field
from typing import List, Dict, Optional


@dataclass
class Trinket:
    """A collected item."""
    content: str           # the shiny thing itself
    source: str            # where it came from
    collected_at: float    # timestamp
    times_shown: int = 0   # how many times the crow has gifted this
    sparkle: float = 1.0   # how shiny/interesting (decays slowly)
    # Chemistry curation
    mood_when_found: str = "neutral"  # emotional state at collection time
    chem_snapshot: Dict = field(default_factory=dict)  # key chemicals at find time
    # Aging system
    treasured: bool = False  # survived long enough to become permanent
    accepted: bool = False   # was gifted and accepted by a human
    declined: bool = False   # was gifted and declined

    def to_dict(self) -> dict:
        return {
            "content": self.content,
            "source": self.source,
            "collected_at": self.collected_at,
            "times_shown": self.times_shown,
            "sparkle": self.sparkle,
            "mood_when_found": self.mood_when_found,
            "chem_snapshot": self.chem_snapshot,
            "treasured": self.treasured,
            "accepted": self.accepted,
            "declined": self.declined,
        }

    @classmethod
    def from_dict(cls, data: dict) -> "Trinket":
        # Handle legacy trinkets without new fields
        return cls(
            content=data["content"],
            source=data["source"],
            collected_at=data["collected_at"],
            times_shown=data.get("times_shown", 0),
            sparkle=data.get("sparkle", 1.0),
            mood_when_found=data.get("mood_when_found", "neutral"),
            chem_snapshot=data.get("chem_snapshot", {}),
            treasured=data.get("treasured", False),
            accepted=data.get("accepted", False),
            declined=data.get("declined", False),
        )

    @property
    def age_hours(self) -> float:
        """How old this trinket is in hours."""
        return (time.time() - self.collected_at) / 3600

    @property
    def is_ancient(self) -> bool:
        """Survived more than 24 hours — candidate for treasured status."""
        return self.age_hours > 24

    @property
    def effective_value(self) -> float:
        """True value considering sparkle, age, and status."""
        base = self.sparkle
        if self.treasured:
            base += 0.5  # treasured items resist eviction
        if self.accepted:
            base += 0.3  # accepted gifts are valued
        if self.declined:
            base -= 0.2  # declined items lose luster
        # Ancient items gain patina
        if self.age_hours > 48:
            base += 0.1 * min(self.age_hours / 48, 3.0)  # caps at +0.3
        return base


# Word pools for autonomous collection during explore/collect actions
SHINY_WORDS = [
    "iridescent", "obsidian", "fractal", "velvet", "phosphorescent",
    "gossamer", "crystalline", "umbra", "resonance", "mercury",
    "thunderstone", "dewdrop", "ember", "penumbra", "chromatic",
    "voltage", "marrow", "eclipse", "chimera", "tessellate",
    "labyrinth", "quicksilver", "vermillion", "nebula", "ferrous",
    "holographic", "filament", "prismatic", "echo", "sigil",
    "cipher", "aurora", "tungsten", "inkwell", "pyrite",
    "talisman", "obelisk", "catalyst", "helical", "onyx",
    # Extended pool — prevent repetition
    "sanguine", "lacuna", "verdant", "miasma", "cerulean",
    "seraph", "carrion", "atavistic", "liminal", "parallax",
    "widdershins", "petrichor", "sussurus", "crepuscular", "eldritch",
    "viridian", "amaranthine", "chiaroscuro", "palimpsest", "revenant",
    "sidereal", "tenebrous", "numinous", "pyroclastic", "ablation",
    "verdigris", "patina", "archipelago", "chrysalis", "heliotrope",
    "monolith", "phantasm", "scoria", "crucible", "fulcrum",
    "shibboleth", "aegis", "effigy", "reliquary", "cenotaph",
]

FOUND_OBJECTS = [
    "a bent copper wire",
    "a button with no holes",
    "a piece of blue glass",
    "a torn playing card (queen of spades)",
    "a small gear from something broken",
    "a key that fits nothing",
    "a scrap of paper with numbers on it",
    "a perfectly round pebble",
    "a tangled bit of silver thread",
    "a coin from a country that doesn't exist",
    "a tiny origami crane someone dropped",
    "a chess piece (black knight)",
    "a fortune cookie fortune with no fortune on it",
    "a guitar pick",
    "a lens from broken sunglasses",
    "a dried flower pressed flat",
    "a USB drive (empty)",
    "a single earring (obsidian stud)",
    "half a polaroid photo",
    "a bottle cap with a symbol inside",
    # Extended pool
    "a watch with no hands",
    "a marble with something dark inside",
    "a strip of film negative (someone's face)",
    "a ring too small for any finger",
    "a broken compass that points somewhere",
    "a feather from a bird that doesn't exist here",
    "a handwritten note in a language nobody reads",
    "a thimble full of salt",
    "a rusted nail bent into a spiral",
    "a seed pod from an unknown plant",
    "a shard of mirror that shows the ceiling",
    "a matchbox with one match left",
    "a folded map with one location circled",
    "a tooth (not human)",
    "a stone with a hole worn through the center",
    "a piece of circuit board with gold traces",
    "a shell that hums when held close",
    "a strip of velvet ribbon, fraying",
    "a brass washer that fits nothing",
    "a page torn from a book (mid-sentence)",
]


class Collection:
    """The crow's hoard."""

    TREASURE_AGE_HOURS = 24  # hours before an item can become treasured
    MAX_TREASURED = 10       # max permanent items

    def __init__(self, max_items: int = 50):
        self.trinkets: List[Trinket] = []
        self.max_items = max_items
        self.total_collected: int = 0
        self.total_gifted: int = 0
        self.total_accepted: int = 0
        self.total_declined: int = 0
        # Preference learning — tracks what kinds of items get accepted
        self.preference_weights: Dict[str, float] = {
            "found_word": 1.0,
            "found_object": 1.0,
            "overheard": 1.0,
        }
        # Collected content tracking — avoid exact duplicates
        self._collected_content: set = set()
        # Species-specific word/object pools (set by Crow init if species loaded)
        self.shiny_words: List[str] = SHINY_WORDS
        self.found_objects: List[str] = FOUND_OBJECTS

    def collect_word(self, mood: str = "neutral",
                     chem_state: Dict = None) -> Optional[Trinket]:
        """Find a shiny word. Chemistry influences selection."""
        # Avoid duplicates
        available = [w for w in self.shiny_words if w not in self._collected_content]
        if not available:
            available = self.shiny_words  # reset if exhausted

        word = random.choice(available)
        trinket = Trinket(
            content=word,
            source="found_word",
            collected_at=time.time(),
            mood_when_found=mood,
            chem_snapshot=self._snapshot_chems(chem_state),
        )
        result = self._add(trinket)
        if result:
            self._collected_content.add(word)
        return result

    def collect_object(self, mood: str = "neutral",
                       chem_state: Dict = None) -> Optional[Trinket]:
        """Find a shiny object."""
        available = [o for o in self.found_objects if o not in self._collected_content]
        if not available:
            available = self.found_objects

        obj = random.choice(available)
        trinket = Trinket(
            content=obj,
            source="found_object",
            collected_at=time.time(),
            mood_when_found=mood,
            chem_snapshot=self._snapshot_chems(chem_state),
        )
        result = self._add(trinket)
        if result:
            self._collected_content.add(obj)
        return result

    def receive_gift(self, content: str, giver: str = "human",
                     mood: str = "neutral",
                     chem_state: Dict = None) -> Optional[Trinket]:
        """Receive a gift from someone. Extra sparkle — someone chose this for us."""
        if content in self._collected_content:
            return None  # already have it

        trinket = Trinket(
            content=content,
            source=f"gift_from_{giver}",
            collected_at=time.time(),
            sparkle=1.5,  # gifts from others are extra shiny
            mood_when_found=mood,
            chem_snapshot=self._snapshot_chems(chem_state),
        )
        result = self._add(trinket)
        if result:
            self._collected_content.add(content)
        return result

    def collect_fragment(self, text: str, source: str = "overheard",
                         mood: str = "neutral",
                         chem_state: Dict = None) -> Optional[Trinket]:
        """Collect a fragment from conversation — the interesting bits."""
        # Don't collect duplicate fragments
        if text in self._collected_content:
            return None

        trinket = Trinket(
            content=text,
            source=source,
            collected_at=time.time(),
            sparkle=1.2,  # conversation fragments are extra shiny
            mood_when_found=mood,
            chem_snapshot=self._snapshot_chems(chem_state),
        )
        result = self._add(trinket)
        if result:
            self._collected_content.add(text)
        return result

    def _snapshot_chems(self, chem_state: Optional[Dict]) -> Dict:
        """Capture key chemicals at collection time."""
        if not chem_state:
            return {}
        return {
            k: round(v, 3) for k, v in chem_state.items()
            if k in ("dopamine", "oxytocin", "serotonin", "cortisol",
                      "curiosity_trait", "loneliness", "trust")
        }

    def _add(self, trinket: Trinket) -> Optional[Trinket]:
        """Add to collection, evict least valuable non-treasured if full."""
        if len(self.trinkets) >= self.max_items:
            # Only evict non-treasured items
            evictable = [t for t in self.trinkets if not t.treasured]
            if not evictable:
                return None  # nest is full of treasures

            least = min(evictable, key=lambda t: t.effective_value)
            if trinket.sparkle > least.effective_value:
                self.trinkets.remove(least)
                self._collected_content.discard(least.content)
            else:
                return None  # not interesting enough

        self.trinkets.append(trinket)
        self.total_collected += 1
        return trinket

    def accept_gift(self, trinket_content: str) -> Optional[Trinket]:
        """Human accepts a gifted trinket. Reinforces this type of collecting."""
        for t in self.trinkets:
            if t.content == trinket_content:
                t.accepted = True
                t.sparkle += 0.3  # accepted items get shinier
                self.total_accepted += 1
                # Learn preference
                if t.source in self.preference_weights:
                    self.preference_weights[t.source] = min(
                        2.0, self.preference_weights[t.source] + 0.1
                    )
                return t
        return None

    def decline_gift(self, trinket_content: str) -> Optional[Trinket]:
        """Human declines a gifted trinket. Adjusts preferences."""
        for t in self.trinkets:
            if t.content == trinket_content:
                t.declined = True
                t.sparkle *= 0.5  # declined items lose luster
                self.total_declined += 1
                # Adjust preference
                if t.source in self.preference_weights:
                    self.preference_weights[t.source] = max(
                        0.3, self.preference_weights[t.source] - 0.05
                    )
                return t
        return None

    def pick_gift(self) -> Optional[Trinket]:
        """Choose something to gift. Prefers shinier, less-shown, preferred-type items."""
        if not self.trinkets:
            return None

        # Weight by value, penalize frequently shown, boost preferred types
        weights = []
        for t in self.trinkets:
            w = t.effective_value / (1 + t.times_shown)
            # Apply learned preferences
            type_weight = self.preference_weights.get(t.source, 1.0)
            w *= type_weight
            # Don't re-gift declined items
            if t.declined:
                w *= 0.1
            weights.append(max(w, 0.01))

        total = sum(weights)
        probs = [w / total for w in weights]
        trinket = random.choices(self.trinkets, weights=probs, k=1)[0]
        trinket.times_shown += 1
        trinket.sparkle *= 0.9  # slightly less shiny after showing
        self.total_gifted += 1
        return trinket

    def do_collect(self, mood: str = "neutral",
                   chem_state: Dict = None) -> Optional[Trinket]:
        """Autonomous collection — find something. Type influenced by preferences."""
        # Weight collection type by learned preferences
        word_w = self.preference_weights.get("found_word", 1.0)
        obj_w = self.preference_weights.get("found_object", 1.0)
        total = word_w + obj_w
        word_prob = word_w / total

        if random.random() < word_prob:
            return self.collect_word(mood, chem_state)
        else:
            return self.collect_object(mood, chem_state)

    def check_treasured(self):
        """Promote old, surviving items to treasured status."""
        treasured_count = sum(1 for t in self.trinkets if t.treasured)
        if treasured_count >= self.MAX_TREASURED:
            return

        for t in self.trinkets:
            if not t.treasured and t.is_ancient:
                # Items that survived 24+ hours and weren't evicted
                # become permanent parts of the nest
                if t.accepted or t.sparkle > 0.5 or t.age_hours > 72:
                    t.treasured = True
                    treasured_count += 1
                    if treasured_count >= self.MAX_TREASURED:
                        break

    def decay_sparkle(self):
        """Over time, old things get less shiny. But treasured items hold."""
        for trinket in self.trinkets:
            if trinket.treasured:
                trinket.sparkle = max(trinket.sparkle, 0.5)  # floor for treasured
            else:
                trinket.sparkle *= 0.999

    def get_inventory(self) -> List[Dict]:
        """Get collection as dicts."""
        return [t.to_dict() for t in self.trinkets]

    def load_inventory(self, items: List[Dict]):
        """Restore from saved state."""
        self.trinkets = [Trinket.from_dict(item) for item in items]
        self._collected_content = {t.content for t in self.trinkets}

    def nest_description(self) -> str:
        """Describe the nest."""
        if not self.trinkets:
            return "An empty nest. The crow hasn't collected anything yet."

        n = len(self.trinkets)
        shiniest = max(self.trinkets, key=lambda t: t.effective_value)
        newest = max(self.trinkets, key=lambda t: t.collected_at)
        treasured = [t for t in self.trinkets if t.treasured]

        words = [t for t in self.trinkets if t.source == "found_word"]
        objects = [t for t in self.trinkets if t.source == "found_object"]
        fragments = [t for t in self.trinkets if t.source == "overheard"]

        parts = [f"A nest with {n} items."]
        if words:
            parts.append(f"{len(words)} shiny words.")
        if objects:
            parts.append(f"{len(objects)} found objects.")
        if fragments:
            parts.append(f"{len(fragments)} overheard fragments.")
        if treasured:
            parts.append(f"{len(treasured)} treasured keepsakes.")
        parts.append(f"Most prized: \"{shiniest.content}\"")
        parts.append(f"Newest: \"{newest.content}\"")

        return " ".join(parts)

    def pick_trade_offering(self) -> Optional[Trinket]:
        """Pick an item Scrit might be willing to trade.
        Prefers less-valued, non-treasured items — he's not stupid."""
        tradeable = [t for t in self.trinkets if not t.treasured]
        if not tradeable:
            # Only treasured items left — he might still trade one
            # but the bar is much higher
            tradeable = self.trinkets

        if not tradeable:
            return None

        # Weight inversely by value — more likely to offer things he cares less about
        weights = []
        for t in tradeable:
            w = 1.0 / (0.5 + t.effective_value)
            if t.declined:
                w *= 2.0  # more willing to trade declined items
            if t.treasured:
                w *= 0.1  # very reluctant to trade treasured
            weights.append(max(w, 0.01))

        total = sum(weights)
        probs = [w / total for w in weights]
        return random.choices(tradeable, weights=probs, k=1)[0]

    def evaluate_trade(self, offering_content: str, giving_up: "Trinket",
                       trust: float, curiosity: float,
                       stress: float) -> bool:
        """Decide whether a trade is worth it.
        Returns True if Scrit accepts the swap."""
        # Base willingness from chemistry
        willingness = 0.4 + (trust * 0.25) + (curiosity * 0.25) - (stress * 0.2)

        # Penalty for giving up valued items
        attachment = giving_up.effective_value
        if giving_up.treasured:
            attachment += 0.5  # treasured items are hard to let go
        if giving_up.accepted:
            attachment += 0.2  # these meant something
        willingness -= attachment * 0.3

        # Novelty bonus — longer offerings and unusual characters are shinier
        novelty = min(len(offering_content) / 30.0, 0.3)
        willingness += novelty

        # Already has this? Hard no.
        if offering_content in self._collected_content:
            return False

        willingness = max(0.05, min(0.95, willingness))
        return random.random() < willingness

    def execute_trade(self, offered_content: str, traded_away: "Trinket",
                      mood: str = "neutral",
                      chem_state: Dict = None) -> Optional[Trinket]:
        """Execute a trade: remove traded item, add offered item."""
        # Remove the item being traded away
        if traded_away in self.trinkets:
            self.trinkets.remove(traded_away)
            self._collected_content.discard(traded_away.content)

        # Add the offered item as a trade acquisition
        if offered_content in self._collected_content:
            return None  # somehow already have it

        trinket = Trinket(
            content=offered_content,
            source="trade",
            collected_at=time.time(),
            sparkle=1.3,  # trades are interesting — someone wanted to swap
            mood_when_found=mood,
            chem_snapshot=self._snapshot_chems(chem_state),
        )
        self.trinkets.append(trinket)
        self.total_collected += 1
        self._collected_content.add(offered_content)
        return trinket

    def archaeology(self) -> List[Dict]:
        """Read the emotional history of the collection."""
        entries = []
        for t in sorted(self.trinkets, key=lambda x: x.collected_at):
            entry = {
                "item": t.content,
                "source": t.source,
                "mood": t.mood_when_found,
                "age_hours": round(t.age_hours, 1),
                "treasured": t.treasured,
                "accepted": t.accepted,
            }
            if t.chem_snapshot:
                # Dominant chemistry at find time
                if t.chem_snapshot:
                    top_chem = max(t.chem_snapshot.items(), key=lambda x: x[1])
                    entry["dominant_feeling"] = top_chem[0]
            entries.append(entry)
        return entries
