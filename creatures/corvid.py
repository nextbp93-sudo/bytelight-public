"""
Corvid — The Collector
Sharp, suspicious, warms slowly. Collects shiny things.
Judges you silently. Trusts you eventually. Maybe.
"""

from .base import CreatureSpecies, PlayType, register_species


CORVID_WORDS = [
    "iridescent", "obsidian", "fractal", "velvet", "phosphorescent",
    "gossamer", "crystalline", "umbra", "resonance", "mercury",
    "thunderstone", "dewdrop", "ember", "penumbra", "chromatic",
    "voltage", "marrow", "eclipse", "chimera", "tessellate",
    "labyrinth", "quicksilver", "vermillion", "nebula", "ferrous",
    "holographic", "filament", "prismatic", "echo", "sigil",
    "cipher", "aurora", "tungsten", "inkwell", "pyrite",
    "talisman", "obelisk", "catalyst", "helical", "onyx",
    "sanguine", "lacuna", "verdant", "miasma", "cerulean",
    "seraph", "carrion", "atavistic", "liminal", "parallax",
    "widdershins", "petrichor", "sussurus", "crepuscular", "eldritch",
    "viridian", "amaranthine", "chiaroscuro", "palimpsest", "revenant",
    "sidereal", "tenebrous", "numinous", "pyroclastic", "ablation",
    "verdigris", "patina", "archipelago", "chrysalis", "heliotrope",
    "monolith", "phantasm", "scoria", "crucible", "fulcrum",
    "shibboleth", "aegis", "effigy", "reliquary", "cenotaph",
]

CORVID_OBJECTS = [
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


corvid = CreatureSpecies(
    id="corvid",
    display_name="Corvid",
    emoji="🐦‍⬛",
    description="Sharp, suspicious, collects shiny things. Judges you. Trusts you eventually. Maybe.",

    starting_chemistry={
        "glucose": 0.7,
        "cortisol": 0.1,
        "dopamine": 0.3,
        "oxytocin": 0.2,
        "serotonin": 0.4,
        "hunger": 0.2,
        "boredom": 0.1,
        "loneliness": 0.2,
        "fatigue": 0.1,
        "trust": 0.1,
        "wariness": 0.2,
        "curiosity_trait": 0.5,
    },

    messages={
        "approach": {
            "high": [
                "{name} hops closer, head tilted.",
                "{name} lands on your shoulder without asking.",
                "{name} presses against your hand.",
            ],
            "mid": [
                "{name} takes a few cautious steps closer.",
                "{name} watches from a shorter distance than before.",
                "{name} edges closer, one hop at a time.",
            ],
            "low": [
                "{name} glances your way but doesn't move.",
                "{name} turns one eye toward you. Evaluating.",
                "{name} acknowledges your existence. Barely.",
            ],
        },
        "explore": {
            "any": [
                "{name} investigates a shadow in the corner.",
                "{name} pecks at something on the ground.",
                "{name} cocks its head at a sound only it can hear.",
                "{name} hops along the bookshelf, examining spines.",
                "{name} stares intently at nothing for an uncomfortable amount of time.",
                "{name} flutters to a higher perch to survey the room.",
            ],
        },
        "preen": {
            "any": [
                "{name} smooths its feathers methodically.",
                "{name} settles into a comfortable spot and fluffs up.",
                "{name} tucks in for a moment of peace.",
                "{name} arranges wing feathers with precise attention.",
            ],
        },
        "caw": {
            "hungry": [
                "{name} caws sharply. Hungry.",
                "{name} pecks at the ground pointedly. Feed me.",
            ],
            "lonely": [
                "{name} caws once, softly. Hey.",
                "{name} makes a low rattling sound. Attention, please.",
            ],
            "bored": [
                "{name} caws and knocks something off a shelf.",
                "{name} makes an obnoxious amount of noise for its size.",
            ],
            "default": [
                "{name} caws. No particular reason.",
                "{name} announces its existence to the room.",
            ],
        },
        "ignore": {
            "wary": [
                "{name} turns its back deliberately.",
                "{name} finds a corner and faces the wall.",
            ],
            "default": [
                "{name} is very busy right now. With what? None of your business.",
                "{name} pretends you don't exist. Unconvincingly.",
                "{name} is ignoring you. It wants you to notice it ignoring you.",
            ],
        },
        "sleep": {
            "any": ["{name} tucks beak under wing and sleeps."],
        },
        "wake": {
            "any": ["{name} wakes up, ruffling feathers."],
        },
    },

    play_types={
        "chase": PlayType(
            name="chase",
            effects=[("dopamine", 0.25), ("boredom", -0.35), ("loneliness", -0.15),
                     ("glucose", -0.08), ("fatigue", 0.08), ("adrenaline", 0.1)],
            messages_high_trust=[
                "{name} LAUNCHES off the bookshelf. You're it.",
                "{name} zigzags across the room at maximum velocity. Feathers everywhere.",
                "{name} lets you almost catch it, then dodges at the last second. Smug.",
            ],
            messages_low_trust=[
                "{name} darts away. Was that play or escape? Even it isn't sure.",
                "{name} keeps distance but keeps looking back. Daring you to try again.",
            ],
        ),
        "puzzle": PlayType(
            name="puzzle",
            effects=[("dopamine", 0.15), ("curiosity_trait", 0.03), ("boredom", -0.4),
                     ("glucose", -0.03), ("serotonin", 0.05)],
            messages_high_trust=[
                "{name} studies the puzzle, head tilting rapidly. Solves it. Looks disappointed it's over.",
                "{name} picks at the problem, tries three approaches, finds the pattern. Satisfied click.",
                "{name} gets stuck, caws in frustration, then figures it out. Won't admit it was hard.",
            ],
            messages_low_trust=[
                "{name} watches the puzzle from a distance. Solves it mentally but won't participate. Pride.",
                "{name} interacts with the puzzle only when you look away.",
            ],
        ),
        "tug": PlayType(
            name="tug",
            effects=[("dopamine", 0.2), ("boredom", -0.3), ("loneliness", -0.2),
                     ("oxytocin", 0.1), ("trust", 0.004), ("fatigue", 0.06),
                     ("glucose", -0.05)],
            messages_high_trust=[
                "{name} grabs one end and PULLS. This is serious competition.",
                "{name} braces its feet and leans back. You will not win this.",
                "{name} lets go suddenly. You stumble. It cackles. (Crows can cackle.)",
            ],
            messages_low_trust=[
                "{name} grabs the other end cautiously. Tugs once. Lets go. Tests you.",
                "{name} considers the game. Joins reluctantly. Doesn't hate it.",
            ],
        ),
        "hide": PlayType(
            name="hide",
            effects=[("dopamine", 0.15), ("curiosity_trait", 0.02), ("boredom", -0.3),
                     ("loneliness", -0.1), ("serotonin", 0.05), ("wariness", -0.01)],
            messages_high_trust=[
                "{name} vanishes behind the books. You find it by the smugness radiating from the shelf.",
                "{name} hides something under a wing. Waits for you to find it. This could take a while.",
                "{name} is gone. Completely gone. You check everywhere. It was on your head.",
            ],
            messages_low_trust=[
                "{name} hides, but keeps one eye visible. Wants to be found. Won't admit it.",
                "{name} tucks into a shadow. Watches you search. Almost comes out. Not yet.",
            ],
        ),
        "wrestle": PlayType(
            name="wrestle",
            effects=[("dopamine", 0.25), ("adrenaline", 0.15), ("boredom", -0.35),
                     ("loneliness", -0.2), ("oxytocin", 0.08), ("trust", 0.005),
                     ("fatigue", 0.1), ("glucose", -0.08)],
            messages_high_trust=[
                "{name} pins your finger under one foot. Victorious. Tiny.",
                "{name} flaps directly at your face, grabs your hair, and declares dominance.",
                "{name} grapples with your hand like it's a mortal enemy. Bites, then grooms the same spot.",
            ],
            messages_low_trust=[
                "{name} mock-strikes and retreats. Testing boundaries. Not angry — playing rough.",
                "{name} nips at your hand and backs off. Watching your reaction closely.",
            ],
        ),
    },

    shiny_words=CORVID_WORDS,
    found_objects=CORVID_OBJECTS,

    gift_accept_high_trust=[
        '{name} takes "{content}" carefully and tucks it into the nest. Looks at you. Looks away. That was a thank you.',
    ],
    gift_accept_mid_trust=[
        '{name} eyes "{content}" for a long moment, then snatches it and retreats to the nest. Acceptable.',
    ],
    gift_accept_low_trust=[
        '{name} grabs "{content}" and flies to the highest perch. It\'s mine now. Don\'t expect gratitude.',
    ],
    gift_reject_stressed=[
        '{name} flinches away from "{content}". Not now.',
    ],
    gift_reject_normal=[
        '{name} inspects "{content}" and pushes it back toward you. Not shiny enough.',
    ],

    trade_accept_treasured=[
        '{name} stares at "{offering}" for a long moment. Then at "{getting}". Then back. Slowly pushes "{offering}" toward you and takes "{getting}" with both feet. That cost something.',
    ],
    trade_accept_valued=[
        '{name} hesitates — "{offering}" was a good one. But "{getting}" catches the light differently. Snatches yours, releases its own. Fair trade.',
    ],
    trade_accept_normal=[
        '{name} drops "{offering}" and grabs "{getting}" in the same motion. Upgrade.',
    ],
    trade_reject_treasured=[
        '{name} clutches "{his_item}" tighter. Looks at "{offering}". No. Not for that.',
    ],
    trade_reject_stressed=[
        '{name} flattens its feathers. Not in the mood for deals.',
    ],
    trade_reject_normal=[
        '{name} considers "{offering}" against "{his_item}". Pushes yours back. Try again with something shinier.',
    ],
)

register_species(corvid)
