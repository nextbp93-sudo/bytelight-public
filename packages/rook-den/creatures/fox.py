"""
Fox — The Trickster
Playful, curious, quick to bond but easily distracted.
Will steal your stuff and look delighted about it.
Runs hot. Burns bright.
"""

from .base import CreatureSpecies, PlayType, register_species


FOX_WORDS = [
    "quicksilver", "amber", "copper", "twilight", "mischief",
    "bramble", "spark", "wildfire", "dusk", "foxfire",
    "clever", "russet", "autumn", "streak", "tangle",
    "riddle", "dash", "flicker", "pounce", "thicket",
    "starlight", "ember", "dewfall", "whisker", "burrow",
    "moonpath", "lichen", "rootwork", "windfall", "shimmer",
    "nimble", "dapple", "thornberry", "kindling", "gossip",
    "tumble", "gleam", "wayward", "scamper", "hedge",
]

FOX_OBJECTS = [
    "a sock (stolen, obviously)",
    "a shiny wrapper from something sweet",
    "a feather that doesn't belong here",
    "someone's glove (just one)",
    "a rubber ball that bounces weird",
    "a piece of tinfoil shaped like a star",
    "a bell that still rings",
    "a ribbon trailing from somewhere",
    "a button that came off someone's coat",
    "a pine cone with sap still on it",
    "a shoe (small, child-sized, muddy)",
    "a hair tie stretched to uselessness",
    "a crumpled receipt from nowhere",
    "a toy mouse with the squeaker removed",
    "a piece of chalk (orange)",
    "a twist tie bent into a figure",
    "a marble — clear with a red swirl inside",
    "a pencil chewed at both ends",
    "a keychain with no keys",
    "a candy wrapper that still smells sweet",
]


fox = CreatureSpecies(
    id="fox",
    display_name="Fox",
    emoji="🦊",
    description="Playful, curious, quick to bond but easily distracted. Will steal your stuff. Delighted about it.",

    starting_chemistry={
        "glucose": 0.6,
        "cortisol": 0.05,
        "dopamine": 0.5,      # runs hot on dopamine — excitement-driven
        "oxytocin": 0.3,      # bonds faster than corvid
        "serotonin": 0.5,     # generally happier baseline
        "hunger": 0.3,        # higher metabolism
        "boredom": 0.2,       # bores faster
        "loneliness": 0.15,
        "fatigue": 0.05,      # more energy
        "trust": 0.25,        # trusts faster
        "wariness": 0.1,      # less suspicious
        "curiosity_trait": 0.7,  # very curious
    },

    mood_emojis={
        "content": "🧡",
        "calm": "🦊",
        "curious": "👃",
        "restless": "💨",
    },

    messages={
        "approach": {
            "high": [
                "{name} bounds over and puts both paws on your leg. HI.",
                "{name} does a full-body wiggle and presses against you.",
                "{name} brings you something. It's your own sock. You're welcome.",
            ],
            "mid": [
                "{name} trots closer, tail swishing.",
                "{name} play-bows in your direction. An invitation.",
                "{name} circles you once, checking the vibe.",
            ],
            "low": [
                "{name} watches from behind furniture. Curious but cautious.",
                "{name} takes one step closer. Then one back. Then two closer.",
                "{name} sniffs the air in your direction. Gathering data.",
            ],
        },
        "explore": {
            "any": [
                "{name} nose-dives into a pile of things. Emerges dusty.",
                "{name} checks every corner of the room. Again.",
                "{name} found something under the couch. Won't show you what.",
                "{name} digs at the carpet like there's buried treasure.",
                "{name} freezes mid-step, ears up. False alarm. Carries on.",
                "{name} investigates a shadow and then pounces on it.",
            ],
        },
        "preen": {
            "any": [
                "{name} curls up and grooms a paw with intense focus.",
                "{name} does the full fox stretch — front down, back up, yawn.",
                "{name} fluffs out its tail and arranges it just so.",
                "{name} nibbles at a spot behind its ear. Important business.",
            ],
        },
        "caw": {  # foxes don't caw — they yip/bark/scream
            "hungry": [
                "{name} makes a sharp yip. Food. Now.",
                "{name} sits by the food spot and stares at you pointedly.",
            ],
            "lonely": [
                "{name} makes a soft chirping sound. Hey. Hey. Play with me.",
                "{name} drops a toy at your feet and waits.",
            ],
            "bored": [
                "{name} knocks something over. Looks at you. Knocks something else over.",
                "{name} makes that SOUND. You know the one. The fox scream.",
            ],
            "default": [
                "{name} yips once. No reason. Just vibes.",
                "{name} makes a chattering noise at the window.",
            ],
        },
        "ignore": {
            "wary": [
                "{name} slinks behind the couch. You know what you did.",
                "{name} tucks its nose under its tail. Conversation over.",
            ],
            "default": [
                "{name} is suddenly VERY interested in its own tail.",
                "{name} looks right at you and then looks away. Devastating.",
                "{name} busies itself with something invisible. You wouldn't understand.",
            ],
        },
        "sleep": {
            "any": ["{name} curls into a tight ball, nose tucked under tail."],
        },
        "wake": {
            "any": ["{name} stretches long and slow, yawns showing every tooth."],
        },
    },

    play_types={
        "chase": PlayType(
            name="chase",
            effects=[("dopamine", 0.3), ("boredom", -0.4), ("loneliness", -0.2),
                     ("glucose", -0.1), ("fatigue", 0.1), ("adrenaline", 0.12)],
            messages_high_trust=[
                "{name} ZOOMS. Around the room. Under the table. Over the couch. ZOOM.",
                "{name} lets you get close then does that impossible fox pivot. Gone.",
                "{name} runs circles around you. Literally. It's a victory lap.",
            ],
            messages_low_trust=[
                "{name} bolts, then peeks around a corner. Was that... fun?",
                "{name} runs, stops, looks back. Come on. Try harder.",
            ],
        ),
        "puzzle": PlayType(
            name="puzzle",
            effects=[("dopamine", 0.2), ("curiosity_trait", 0.04), ("boredom", -0.35),
                     ("glucose", -0.03), ("serotonin", 0.05)],
            messages_high_trust=[
                "{name} paws at the puzzle, tail wagging. Gets it. Gets it FAST.",
                "{name} tilts its head, tries a thing, fails, tries another thing. Yelps in triumph.",
                "{name} solves it and immediately wants another one. More. MORE.",
            ],
            messages_low_trust=[
                "{name} approaches the puzzle sideways. Gives it a careful paw. Interesting.",
                "{name} watches you demonstrate, then does it better. Of course.",
            ],
        ),
        "tug": PlayType(
            name="tug",
            effects=[("dopamine", 0.25), ("boredom", -0.35), ("loneliness", -0.2),
                     ("oxytocin", 0.12), ("trust", 0.005), ("fatigue", 0.07),
                     ("glucose", -0.06)],
            messages_high_trust=[
                "{name} grabs the toy and SHAKES. Death grip. This is WAR.",
                "{name} growl-plays. Tiny growls. Not scary. Hilarious.",
                "{name} wins the tug. Parades around the room with the prize. So proud.",
            ],
            messages_low_trust=[
                "{name} takes one end gently. Testing. One tug. Drops it. Thinking about it.",
                "{name} plays tug but won't make eye contact yet. Getting there.",
            ],
        ),
        "hide": PlayType(
            name="hide",
            effects=[("dopamine", 0.2), ("curiosity_trait", 0.03), ("boredom", -0.35),
                     ("loneliness", -0.15), ("serotonin", 0.05)],
            messages_high_trust=[
                "{name} hides behind a cushion. Its tail sticks out. Doesn't know.",
                "{name} buries something and expects you to find it. You have ten seconds.",
                "{name} disappears under a blanket and goes completely still. Found you!... wait.",
            ],
            messages_low_trust=[
                "{name} wedges into a tight space. Watches with bright eyes.",
                "{name} hides your stuff instead of hiding itself. Creative interpretation.",
            ],
        ),
        "wrestle": PlayType(
            name="wrestle",
            effects=[("dopamine", 0.3), ("adrenaline", 0.12), ("boredom", -0.4),
                     ("loneliness", -0.2), ("oxytocin", 0.1), ("trust", 0.006),
                     ("fatigue", 0.12), ("glucose", -0.1)],
            messages_high_trust=[
                "{name} launches at your hand, all paws and teeth and absolutely no damage. FIGHT ME.",
                "{name} rolls onto its back and bats at you with all four paws. Total chaos.",
                "{name} wins the wrestle. Lies on your hand like a conqueror.",
            ],
            messages_low_trust=[
                "{name} play-snaps near your hand. Not a bite. An invitation. Probably.",
                "{name} grapples cautiously. Lets go fast. Comes back for more.",
            ],
        ),
    },

    shiny_words=FOX_WORDS,
    found_objects=FOX_OBJECTS,

    gift_accept_high_trust=[
        '{name} takes "{content}" and does a little hop. YES. Runs off with it.',
    ],
    gift_accept_mid_trust=[
        '{name} sniffs "{content}" carefully, then picks it up. Tail swish. Acceptable.',
    ],
    gift_accept_low_trust=[
        '{name} snatches "{content}" and bolts to its den. MINE.',
    ],
    gift_reject_stressed=[
        '{name} flattens its ears at "{content}". Not right now.',
    ],
    gift_reject_normal=[
        '{name} sniffs "{content}", wrinkles its nose, and trots away. Try again.',
    ],

    trade_accept_treasured=[
        '{name} looks between "{offering}" and "{getting}" for a long time. Whines softly. Pushes "{offering}" toward you with its nose. Takes "{getting}" and retreats. That was hard.',
    ],
    trade_accept_valued=[
        '{name} drops "{offering}" and grabs "{getting}" in one smooth fox motion. Good deal.',
    ],
    trade_accept_normal=[
        '{name} barely looks at "{offering}" before snatching "{getting}". Upgrade!',
    ],
    trade_reject_treasured=[
        '{name} curls around "{his_item}" protectively. MINE. No.',
    ],
    trade_reject_stressed=[
        '{name} hunkers down. Not trading. Not today.',
    ],
    trade_reject_normal=[
        '{name} sniffs "{offering}" and turns up its nose. "{his_item}" is better.',
    ],
)

register_species(fox)
