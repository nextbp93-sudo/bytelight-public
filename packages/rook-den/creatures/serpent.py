"""
Serpent — The Patient
Observant, low energy cost, slow everything.
Slowest trust build but deepest bond.
Watches. Waits. Knows more than you think.
"""

from .base import CreatureSpecies, PlayType, register_species


SERPENT_WORDS = [
    "basalt", "coil", "patience", "venom", "ancient",
    "obsidian", "scaled", "thermal", "hibernate", "shed",
    "lithic", "sinuous", "oracular", "bedrock", "molt",
    "seismic", "dormant", "subterranean", "fossil", "tectonic",
    "granite", "calcite", "petrified", "geode", "magma",
    "sediment", "stratum", "erosion", "mineral", "quartz",
    "serpentine", "slate", "jade", "basalt", "marble",
    "feldspar", "pumice", "flint", "gneiss", "mica",
]

SERPENT_OBJECTS = [
    "a warm stone from a sunlit spot",
    "a shed skin, perfectly intact",
    "a smooth river pebble",
    "a piece of dark amber with something inside",
    "a bone bleached white by time",
    "a black feather (someone else's loss)",
    "a geode cracked to show crystals",
    "a piece of petrified wood",
    "a small fossil (trilobite)",
    "a coin worn smooth by centuries",
    "a piece of volcanic glass",
    "a snake stone (naturally holed)",
    "a clay shard with faded markings",
    "a piece of meteorite (iron-nickel)",
    "a perfectly round egg stone",
    "a fragment of obsidian, still sharp",
    "a tooth from something larger",
    "a dried seed that rattles inside",
    "a piece of copper turned green",
    "a crystal point, clouded with age",
]


serpent = CreatureSpecies(
    id="serpent",
    display_name="Serpent",
    emoji="🐍",
    description="Patient, observant, slow. Deepest bond in the game — if you earn it.",

    starting_chemistry={
        "glucose": 0.8,       # efficient metabolism — doesn't need much
        "cortisol": 0.05,
        "dopamine": 0.2,      # not excitement-driven
        "oxytocin": 0.1,      # reserved
        "serotonin": 0.5,     # calm baseline
        "hunger": 0.1,        # eats rarely, doesn't get hungry fast
        "boredom": 0.05,      # almost never bored — patient by nature
        "loneliness": 0.15,
        "fatigue": 0.05,      # conserves energy
        "trust": 0.05,        # starts lowest trust of all species
        "wariness": 0.3,
        "curiosity_trait": 0.35,  # curious but slow about it
    },

    mood_emojis={
        "content": "🌡️",
        "calm": "🐍",
        "curious": "👅",
        "restless": "〰️",
        "agitated": "🔥",
    },

    messages={
        "approach": {
            "high": [
                "{name} glides toward you and coils loosely around your wrist. Warm.",
                "{name} rests its head against your hand. Chooses to be here.",
                "{name} drapes across your shoulders. You are the warm thing now.",
            ],
            "mid": [
                "{name} moves in your direction. Slowly. Deliberately.",
                "{name} tastes the air near you. Processing.",
                "{name} comes closer than yesterday. Progress measured in inches.",
            ],
            "low": [
                "{name} watches from the warm corner. Still.",
                "{name} is aware of you. The tongue flickers.",
                "{name} does not move. But it's facing you now. That's something.",
            ],
        },
        "explore": {
            "any": [
                "{name} slides along the baseboard, tongue flickering. Mapping.",
                "{name} investigates a warm spot on the floor. Stays there.",
                "{name} disappears under something. Reappears somewhere impossible.",
                "{name} coils around an object and considers it for ten minutes.",
                "{name} finds a new thermal gradient. Adjusts position by millimeters.",
                "{name} is motionless. But its eyes followed you across the room.",
            ],
        },
        "preen": {
            "any": [
                "{name} rubs against a rough surface. Satisfying.",
                "{name} coils into a perfect spiral and goes still. Recharging.",
                "{name} basks. Doesn't move. This is the whole activity.",
                "{name} settles into its warm spot with a slow exhale.",
            ],
        },
        "caw": {
            "hungry": [
                "{name} is at the feeding spot. Waiting. It can wait longer than you.",
                "{name} watches you eat. Says nothing. The silence is loud.",
            ],
            "lonely": [
                "{name} appears where you are. That's the whole message.",
                "{name} is closer than it was. You didn't see it move.",
            ],
            "bored": [
                "{name} pushes something off a shelf. Slowly. Watching it fall. Watching you.",
                "{name} explores the same corner again. But more aggressively.",
            ],
            "default": [
                "{name} is present. That's the communication.",
                "{name} hisses softly. Not a threat. A breath.",
            ],
        },
        "ignore": {
            "wary": [
                "{name} coils tighter. Walls up.",
                "{name} withdraws to the darkest spot available. Boundary drawn.",
            ],
            "default": [
                "{name} is perfectly still. Not ignoring. Just not acknowledging.",
                "{name} is somewhere in the room. You aren't sure where. That's intentional.",
                "{name} closes its eyes. This is not sleep. This is a statement.",
            ],
        },
        "sleep": {
            "any": ["{name} coils into a tight spiral and goes still. Deep stillness."],
        },
        "wake": {
            "any": ["{name} uncurls. One slow movement. Eyes open. Assessing."],
        },
    },

    play_types={
        "chase": PlayType(
            name="chase",
            effects=[("dopamine", 0.15), ("boredom", -0.2), ("loneliness", -0.1),
                     ("glucose", -0.04), ("fatigue", 0.04), ("adrenaline", 0.08)],
            messages_high_trust=[
                "{name} strikes at the moving thing. Lightning fast. Back to stillness.",
                "{name} follows the target with preternatural focus. Then moves. Once.",
                "{name} chases in the serpent way — complete stillness, then explosive motion.",
            ],
            messages_low_trust=[
                "{name} watches the movement. Head tracks perfectly. Doesn't strike yet.",
                "{name} follows with its eyes only. Patience. Always patience.",
            ],
        ),
        "puzzle": PlayType(
            name="puzzle",
            effects=[("dopamine", 0.12), ("curiosity_trait", 0.04), ("boredom", -0.3),
                     ("glucose", -0.02), ("serotonin", 0.06)],
            messages_high_trust=[
                "{name} explores every surface of the puzzle methodically. Finds the way through. Unhurried.",
                "{name} approaches the puzzle like water — finding the path of least resistance.",
                "{name} solves it. You didn't see when. Only that it's done.",
            ],
            messages_low_trust=[
                "{name} observes the puzzle from afar. Hours later, it's been moved. Slightly.",
                "{name} investigates when the room is quiet. Takes its time.",
            ],
        ),
        "tug": PlayType(
            name="tug",
            effects=[("dopamine", 0.15), ("boredom", -0.2), ("loneliness", -0.15),
                     ("oxytocin", 0.08), ("trust", 0.004), ("fatigue", 0.03)],
            messages_high_trust=[
                "{name} coils around the object. Holds. Unyielding. You pull, it holds. Stalemate.",
                "{name} wraps once and squeezes. You're not winning this. Physics is on its side.",
                "{name} releases suddenly. You stumble. It watches. Was that humor?",
            ],
            messages_low_trust=[
                "{name} wraps loosely. Testing the interaction. Lets go quickly.",
                "{name} coils around one end. Holds briefly. Releases. Considering.",
            ],
        ),
        "hide": PlayType(
            name="hide",
            effects=[("dopamine", 0.1), ("curiosity_trait", 0.02), ("boredom", -0.2),
                     ("loneliness", -0.1), ("serotonin", 0.06), ("wariness", -0.015)],
            messages_high_trust=[
                "{name} disappears. You search the room. It's behind you. Has been the whole time.",
                "{name} hides an item. You search. It leads you with tongue-flicks. Warm, warmer.",
                "{name} finds a spot so good you start to worry. Then a tongue flicks from inside a boot.",
            ],
            messages_low_trust=[
                "{name} goes still against the background. Camouflage. You lose it for a full minute.",
                "{name} slides into a shadow and vanishes. Comes out when it's ready.",
            ],
        ),
        "wrestle": PlayType(
            name="wrestle",
            effects=[("dopamine", 0.15), ("adrenaline", 0.08), ("boredom", -0.25),
                     ("loneliness", -0.15), ("oxytocin", 0.06), ("trust", 0.004),
                     ("fatigue", 0.06), ("glucose", -0.04)],
            messages_high_trust=[
                "{name} wraps around your hand. Squeezes gently. More hug than fight.",
                "{name} constricts your wrist — not tight. Enough to feel. Then releases. Trust exercise.",
                "{name} coils around the offered hand and just... holds. Warm. Present. This is the game.",
            ],
            messages_low_trust=[
                "{name} wraps once, loosely. Lets go immediately. Boundary test.",
                "{name} strikes softly at your palm. Mouth closed. Not a bite. A touch.",
            ],
        ),
    },

    shiny_words=SERPENT_WORDS,
    found_objects=SERPENT_OBJECTS,

    gift_accept_high_trust=[
        '{name} takes "{content}" and coils around it. Holds it against warmth. Yours now.',
    ],
    gift_accept_mid_trust=[
        '{name} tastes the air around "{content}". Slides closer. Takes it slowly. Acceptance.',
    ],
    gift_accept_low_trust=[
        '{name} takes "{content}" when you aren\'t watching. It was always going to.',
    ],
    gift_reject_stressed=[
        '{name} recoils from "{content}". Wrong time.',
    ],
    gift_reject_normal=[
        '{name} investigates "{content}" thoroughly and leaves it where it is. Not this.',
    ],

    trade_accept_treasured=[
        '{name} holds "{offering}" in a loose coil for a long time. Then slowly, slowly, releases it toward you. Takes "{getting}" and retreats to process.',
    ],
    trade_accept_valued=[
        '{name} considers the exchange for longer than seems necessary. Pushes "{offering}" forward. Claims "{getting}." Fair.',
    ],
    trade_accept_normal=[
        '{name} releases "{offering}" and coils around "{getting}." Swift for something so patient.',
    ],
    trade_reject_treasured=[
        '{name} tightens around "{his_item}." The answer is in the grip.',
    ],
    trade_reject_stressed=[
        '{name} withdraws. No deals. Not now.',
    ],
    trade_reject_normal=[
        '{name} tastes the air around "{offering}." Turns away. "{his_item}" stays.',
    ],
)

register_species(serpent)
