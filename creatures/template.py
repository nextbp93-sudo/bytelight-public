"""
TEMPLATE — Make Your Own Creature
Copy this file, rename it, and fill in the blanks.

The engine handles all the actual behavior — biochemistry, brain,
collection, learning, persistence. Your job is just personality:
what does this creature sound like? What does it collect? How does
it react?

Steps:
1. Copy this file to creatures/yourspecies.py
2. Fill in the species definition below
3. Add your import to creatures/__init__.py
4. Run the game — it'll show up in the starter picker

The {name} placeholder in messages gets replaced with whatever
the player names their creature.
"""

from .base import CreatureSpecies, PlayType, register_species


# ---- WORD POOL ----
# 40+ words your creature finds shiny/interesting.
# These are what it collects when exploring.
YOUR_WORDS = [
    # Add words here — they become collectible items
    # Think: what fascinates this creature?
    "example", "placeholder",
]

# ---- OBJECT POOL ----
# 20+ physical trinkets your creature might find.
# Be specific and flavorful — these are the nest contents.
YOUR_OBJECTS = [
    # "a thing with a quality",
    # "another thing (with a detail)",
    "a placeholder object",
]


your_species = CreatureSpecies(
    # ---- IDENTITY ----
    id="your_species",          # machine name, no spaces
    display_name="Your Species", # display name
    emoji="🐾",                 # emoji for status display
    description="One line describing the personality. Hook them.",

    # ---- STARTING CHEMISTRY ----
    # These numbers (0.0-1.0) define how the creature FEELS at birth.
    # Higher trust = bonds faster. Higher wariness = more cautious.
    # Higher curiosity = explores more. Higher serotonin = happier baseline.
    # Experiment! The brain learns from here.
    starting_chemistry={
        "glucose": 0.7,         # energy reserve (higher = more active early)
        "cortisol": 0.1,        # stress (keep low unless anxious creature)
        "dopamine": 0.3,        # reward/excitement baseline
        "oxytocin": 0.2,        # bonding chemical
        "serotonin": 0.4,       # contentment/happiness baseline
        "hunger": 0.2,          # how hungry at start
        "boredom": 0.1,         # how bored at start
        "loneliness": 0.2,      # how lonely at start
        "fatigue": 0.1,         # how tired at start
        "trust": 0.1,           # starting trust (0.05=serpent, 0.25=fox)
        "wariness": 0.2,        # starting suspicion (0.35=cat, 0.1=fox)
        "curiosity_trait": 0.5, # how curious (0.35=serpent, 0.7=fox)
    },

    # ---- MOOD EMOJIS (optional overrides) ----
    mood_emojis={
        # Override any default mood emoji:
        # "content": "💚",
        # "calm": "🌿",
    },

    # ---- MESSAGES ----
    # {name} gets replaced with the creature's name.
    # Trust levels: "high" (>0.6), "mid" (0.3-0.6), "low" (<0.3)
    # Some actions use "any" (trust-independent) or special keys.
    messages={
        "approach": {
            "high": ["{name} comes close. Trust earned."],
            "mid": ["{name} approaches cautiously."],
            "low": ["{name} watches from a distance."],
        },
        "explore": {
            "any": [
                "{name} investigates something.",
                "{name} looks around.",
            ],
        },
        "preen": {
            "any": ["{name} grooms itself."],
        },
        "caw": {  # the creature's vocalization
            "hungry": ["{name} makes a sound. Hungry."],
            "lonely": ["{name} makes a sound. Hey."],
            "bored": ["{name} makes a sound. Bored."],
            "default": ["{name} makes a sound."],
        },
        "ignore": {
            "wary": ["{name} hides."],
            "default": ["{name} ignores you."],
        },
        "sleep": {
            "any": ["{name} sleeps."],
        },
        "wake": {
            "any": ["{name} wakes up."],
        },
    },

    # ---- PLAY TYPES ----
    # Define what play looks like for this species.
    # Chemistry effects: (chemical_name, amount) — positive adds, negative subtracts.
    # You can change the effect balance to make play feel different.
    play_types={
        "chase": PlayType(
            name="chase",
            effects=[("dopamine", 0.25), ("boredom", -0.35), ("loneliness", -0.15),
                     ("glucose", -0.08), ("fatigue", 0.08), ("adrenaline", 0.1)],
            messages_high_trust=["{name} chases! Having fun."],
            messages_low_trust=["{name} chases, cautiously."],
        ),
        "puzzle": PlayType(
            name="puzzle",
            effects=[("dopamine", 0.15), ("curiosity_trait", 0.03), ("boredom", -0.4),
                     ("glucose", -0.03), ("serotonin", 0.05)],
            messages_high_trust=["{name} solves the puzzle."],
            messages_low_trust=["{name} watches the puzzle."],
        ),
        "tug": PlayType(
            name="tug",
            effects=[("dopamine", 0.2), ("boredom", -0.3), ("loneliness", -0.2),
                     ("oxytocin", 0.1), ("trust", 0.004), ("fatigue", 0.06)],
            messages_high_trust=["{name} tugs!"],
            messages_low_trust=["{name} tugs once. Lets go."],
        ),
        "hide": PlayType(
            name="hide",
            effects=[("dopamine", 0.15), ("curiosity_trait", 0.02), ("boredom", -0.3),
                     ("loneliness", -0.1), ("serotonin", 0.05)],
            messages_high_trust=["{name} hides. Good luck."],
            messages_low_trust=["{name} hides. Carefully."],
        ),
        "wrestle": PlayType(
            name="wrestle",
            effects=[("dopamine", 0.25), ("adrenaline", 0.15), ("boredom", -0.35),
                     ("loneliness", -0.2), ("oxytocin", 0.08), ("trust", 0.005),
                     ("fatigue", 0.1)],
            messages_high_trust=["{name} wrestles!"],
            messages_low_trust=["{name} wrestles cautiously."],
        ),
    },

    shiny_words=YOUR_WORDS,
    found_objects=YOUR_OBJECTS,

    # ---- GIFT RESPONSES ----
    # {content} = the gift item, {name} = creature name
    gift_accept_high_trust=['{name} takes "{content}". Happy.'],
    gift_accept_mid_trust=['{name} takes "{content}". Cautiously.'],
    gift_accept_low_trust=['{name} takes "{content}". Suspiciously.'],
    gift_reject_stressed=['{name} rejects "{content}". Not now.'],
    gift_reject_normal=['{name} rejects "{content}". Not interesting.'],

    # ---- TRADE RESPONSES ----
    # {offering} = what creature gives, {getting} = what it receives
    # {his_item} = what creature is keeping (reject messages)
    trade_accept_treasured=['{name} reluctantly trades "{offering}" for "{getting}".'],
    trade_accept_valued=['{name} trades "{offering}" for "{getting}".'],
    trade_accept_normal=['{name} swaps "{offering}" for "{getting}". Easy.'],
    trade_reject_treasured=['{name} won\'t give up "{his_item}".'],
    trade_reject_stressed=['{name} isn\'t trading right now.'],
    trade_reject_normal=['{name} keeps "{his_item}" over "{offering}".'],

    # ---- UNIQUE MECHANIC (optional) ----
    # Set to None if no special behavior, or use a string key:
    # "nocturnal" — chemistry boost at night
    # You can also define new ones in the engine.
    unique_mechanic=None,
    unique_mechanic_description=None,
)

# Uncomment this line when your species is ready:
# register_species(your_species)
