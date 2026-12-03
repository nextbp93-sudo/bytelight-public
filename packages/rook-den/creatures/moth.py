"""
Moth — The Drawn
Fragile, reactive, drawn to light and warmth.
Most emotionally volatile. Nocturnal bonus.
Burns bright. Sometimes too bright.
"""

from .base import CreatureSpecies, PlayType, register_species


MOTH_WORDS = [
    "luminous", "phosphor", "filament", "aurora", "glow",
    "lantern", "incandescent", "starfire", "beacon", "spark",
    "candle", "flicker", "ember", "radiance", "shimmer",
    "prism", "dawn", "dusk", "twilight", "moonlight",
    "firefly", "bioluminescent", "halcyon", "ethereal", "gossamer",
    "iridescent", "opalescent", "nebula", "corona", "solstice",
    "lambent", "lustrous", "nacreous", "aureate", "crepuscular",
    "diaphanous", "effulgent", "lucent", "pellucid", "scintilla",
]

MOTH_OBJECTS = [
    "a piece of sea glass (frosted green)",
    "a birthday candle, slightly melted",
    "a glow stick (spent, but pretty)",
    "a shard of stained glass",
    "a firefly jar (empty now)",
    "a tiny LED pulled from something",
    "a piece of fiber optic cable",
    "a prism that makes rainbows",
    "a sequin from a costume",
    "a piece of mica that catches light",
    "a Christmas light bulb (just one)",
    "a strip of holographic paper",
    "a broken mirror shard (still reflects)",
    "a piece of quartz (milky, glowing)",
    "a glow-in-the-dark star (ceiling kind)",
    "a moonstone chip",
    "a piece of mother-of-pearl shell",
    "a cat's eye marble",
    "a piece of bismuth (rainbow oxidation)",
    "a glass bead with a light trapped inside (not really, but almost)",
]


moth = CreatureSpecies(
    id="moth",
    display_name="Moth",
    emoji="🦋",  # no moth emoji exists. the indignity.
    description="Fragile, luminous, drawn to anything bright. Most emotionally reactive. Nocturnal.",

    starting_chemistry={
        "glucose": 0.5,       # fragile metabolism
        "cortisol": 0.15,     # slightly anxious baseline
        "dopamine": 0.4,      # responsive to stimulation
        "oxytocin": 0.25,
        "serotonin": 0.35,    # lower baseline happiness — more volatile
        "hunger": 0.25,
        "boredom": 0.15,
        "loneliness": 0.25,   # feels absence more keenly
        "fatigue": 0.15,
        "trust": 0.2,
        "wariness": 0.15,
        "curiosity_trait": 0.65,  # drawn to things — high curiosity
    },

    mood_emojis={
        "content": "✨",
        "calm": "🌙",
        "curious": "🔦",
        "restless": "🕯️",
        "lonely": "🌑",
        "agitated": "🔥",
        "neutral": "🦋",
    },

    messages={
        "approach": {
            "high": [
                "{name} flutters to your hand and settles. Wings fold slowly. Safe.",
                "{name} lands on your shoulder and just... stays. Warmth.",
                "{name} bumps against you gently, like headlights through fog.",
            ],
            "mid": [
                "{name} circles you once, twice. Getting closer with each pass.",
                "{name} lands nearby and opens its wings. Showing you the pattern.",
                "{name} orbits the space around you. Drawn but uncertain.",
            ],
            "low": [
                "{name} flutters at the edge of the light. Watching.",
                "{name} is drawn in your direction but won't land. Not yet.",
                "{name} keeps you in sight. Circling the periphery.",
            ],
        },
        "explore": {
            "any": [
                "{name} spirals toward a light source. Mesmerized.",
                "{name} lands on something new and opens its wings wide. Tasting the air.",
                "{name} discovers a shadow and flutters away from it. Nope.",
                "{name} finds a warm surface and settles on it. Heaven.",
                "{name} bumps into something. Changes course. Bumps into it again.",
                "{name} traces the edge of every light source in the room.",
            ],
        },
        "preen": {
            "any": [
                "{name} flexes its wings slowly. Testing. Beautiful.",
                "{name} cleans an antenna with one delicate leg.",
                "{name} opens its wings fully. Drinks in whatever light is available.",
                "{name} rests in a warm spot and goes still. Charging.",
            ],
        },
        "caw": {
            "hungry": [
                "{name} flutters anxiously near the light. Running low.",
                "{name} bumps against you. Once. Twice. Feed me? Please?",
            ],
            "lonely": [
                "{name} flutters in small circles. Where did everyone go.",
                "{name} lands where you last were. Waits.",
            ],
            "bored": [
                "{name} spirals wildly around the room. SOMETHING needs to happen.",
                "{name} repeatedly lands on and launches from the same spot. Restless.",
            ],
            "default": [
                "{name} vibrates its wings. A tiny sound. A pulse.",
                "{name} bumps against the nearest light source. Moth things.",
            ],
        },
        "ignore": {
            "wary": [
                "{name} retreats to the darkest corner. Unusual. Concerning.",
                "{name} folds its wings tight. Small. Hidden.",
            ],
            "default": [
                "{name} is intensely focused on a lamp. You are not a lamp.",
                "{name} is busy being beautiful. Try later.",
                "{name} pretends to be wallpaper. The pattern doesn't match.",
            ],
        },
        "sleep": {
            "any": ["{name} folds its wings and clings to a quiet surface. Dusk."],
        },
        "wake": {
            "any": ["{name} opens its wings slowly. Tests the light. Orients."],
        },
    },

    play_types={
        "chase": PlayType(
            name="chase",
            effects=[("dopamine", 0.3), ("boredom", -0.35), ("loneliness", -0.15),
                     ("glucose", -0.08), ("fatigue", 0.1), ("adrenaline", 0.08)],
            messages_high_trust=[
                "{name} spirals after the target in wild, beautiful arcs. Joy in motion.",
                "{name} chases the light across the room. Catches it. It's not the light. Chases again.",
                "{name} does a loop-de-loop mid-chase. Showing off.",
            ],
            messages_low_trust=[
                "{name} follows the movement at a safe distance. Drawn but wary.",
                "{name} chases in short bursts. Retreats. Chases again. Building courage.",
            ],
        ),
        "puzzle": PlayType(
            name="puzzle",
            effects=[("dopamine", 0.2), ("curiosity_trait", 0.04), ("boredom", -0.35),
                     ("glucose", -0.03), ("serotonin", 0.05)],
            messages_high_trust=[
                "{name} lands on the puzzle and walks across it. Feels the shape. Understands.",
                "{name} tries, fails, flutters in agitation, tries again differently. Gets it. WINGS SPREAD.",
                "{name} approaches the problem from seven angles. Literally. Wing-assisted thinking.",
            ],
            messages_low_trust=[
                "{name} circles the puzzle from above. Mapping before committing.",
                "{name} lands briefly, touches the puzzle, launches back up. Processing.",
            ],
        ),
        "tug": PlayType(
            name="tug",
            effects=[("dopamine", 0.2), ("boredom", -0.25), ("loneliness", -0.15),
                     ("oxytocin", 0.1), ("trust", 0.005), ("fatigue", 0.05)],
            messages_high_trust=[
                "{name} grips the thread and PULLS with everything it has. Tiny but determined.",
                "{name} tugs with its legs while wings beat for leverage. Surprisingly strong.",
                "{name} wins the tug through sheer stubborn fluttering. Refuses to let go.",
            ],
            messages_low_trust=[
                "{name} grasps the thread. Holds. Lets go. Holds again. Commitment issues.",
                "{name} tugs once, softly. Checks your reaction. Tugs again.",
            ],
        ),
        "hide": PlayType(
            name="hide",
            effects=[("dopamine", 0.15), ("curiosity_trait", 0.02), ("boredom", -0.25),
                     ("loneliness", -0.1), ("serotonin", 0.06), ("wariness", -0.01)],
            messages_high_trust=[
                "{name} lands on a matching surface. Camouflage activated. Gone. (It's right there.)",
                "{name} hides behind the lamp. You can see its shadow. Adorable.",
                "{name} tucks into a fold of fabric and goes perfectly still. Found by glow alone.",
            ],
            messages_low_trust=[
                "{name} flutters to a high, dark corner. Natural instinct. Comes back when the light is right.",
                "{name} clings to the ceiling. Watching from above. Safe distance.",
            ],
        ),
        "wrestle": PlayType(
            name="wrestle",
            effects=[("dopamine", 0.2), ("adrenaline", 0.1), ("boredom", -0.3),
                     ("loneliness", -0.15), ("oxytocin", 0.08), ("trust", 0.005),
                     ("fatigue", 0.08), ("glucose", -0.05)],
            messages_high_trust=[
                "{name} grapples with your finger using all six legs. Fierce. Adorable. Fierce.",
                "{name} lands on your hand and flaps aggressively. This is combat. Apparently.",
                "{name} wrestles the offered object and wins through attrition. Never. Letting. Go.",
            ],
            messages_low_trust=[
                "{name} touches down, grabs, launches. Hit and run tactics.",
                "{name} engages briefly. Wings flare in warning. Backs off. Comes back.",
            ],
        ),
    },

    shiny_words=MOTH_WORDS,
    found_objects=MOTH_OBJECTS,

    # Unique mechanic: nocturnal bonus
    # Chemistry boost during night hours (10pm-6am)
    unique_mechanic="nocturnal",
    unique_mechanic_description="Gets a chemistry boost at night — happier, more curious, more trusting in the dark hours.",

    gift_accept_high_trust=[
        '{name} takes "{content}" and wraps around it. Wings glow. Literally radiant.',
    ],
    gift_accept_mid_trust=[
        '{name} circles "{content}" three times then lands on it. Claimed.',
    ],
    gift_accept_low_trust=[
        '{name} takes "{content}" in the dark when you aren\'t looking. Shiny.',
    ],
    gift_reject_stressed=[
        '{name} flutters away from "{content}" in agitation. Too much right now.',
    ],
    gift_reject_normal=[
        '{name} inspects "{content}" and drifts away. Doesn\'t catch the light right.',
    ],

    trade_accept_treasured=[
        '{name} clings to "{offering}" with all six legs. Trembles. Slowly, slowly releases. Takes "{getting}" and flies to the darkest corner to be alone with it.',
    ],
    trade_accept_valued=[
        '{name} hovers between "{offering}" and "{getting}." Lands on the new one. Decision made. Wings spread.',
    ],
    trade_accept_normal=[
        '{name} drops "{offering}" mid-flight and catches "{getting}" on the way down. Smooth.',
    ],
    trade_reject_treasured=[
        '{name} wraps around "{his_item}" and dims. Not happening.',
    ],
    trade_reject_stressed=[
        '{name} retreats. Can\'t even look at "{offering}" right now.',
    ],
    trade_reject_normal=[
        '{name} examines "{offering}" from every angle. Flies past it. "{his_item}" catches more light.',
    ],
)

register_species(moth)
