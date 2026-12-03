"""
Cat — The Sovereign
Independent, high wariness, selective affection.
Ignores you on purpose. When it loves you, you KNOW.
Does not fetch. Fetches ironically.
"""

from .base import CreatureSpecies, PlayType, register_species


CAT_WORDS = [
    "midnight", "velvet", "shadow", "silk", "moonbeam",
    "whisper", "obsidian", "grace", "sovereign", "slink",
    "prowl", "elegant", "disdain", "poise", "languid",
    "ivory", "onyx", "plush", "aloof", "regalia",
    "nocturne", "sable", "pristine", "imperious", "lithe",
    "supple", "indolent", "sphinx", "enigma", "porcelain",
    "opulent", "sardonic", "mercurial", "repose", "inscrutable",
    "exquisite", "luminous", "rapture", "gossamer", "demure",
]

CAT_OBJECTS = [
    "a hair tie (yours, obviously)",
    "a bottle cap batted under the fridge",
    "a crumpled piece of paper, perfect for batting",
    "a twist tie — deadly prey",
    "a single olive (rolled under the couch)",
    "a pen that no longer works",
    "a receipt that was important",
    "a dust bunny the size of a mouse",
    "a rubber band — mortal enemy",
    "a piece of kibble saved for later",
    "an earplug (chewed)",
    "a bread tie in a strategic location",
    "a paperclip, straightened by tiny teeth",
    "your dignity (confiscated)",
    "a cork from a wine bottle",
    "a small pompom from a craft project",
    "a leaf tracked in from outside",
    "a Q-tip (contraband)",
    "a balled-up piece of aluminum foil",
    "one (1) decorative bead from somewhere",
]


cat = CreatureSpecies(
    id="cat",
    display_name="Cat",
    emoji="🐈‍⬛",
    description="Independent, imperious, ignores you on purpose. When it loves you, you KNOW.",

    starting_chemistry={
        "glucose": 0.6,
        "cortisol": 0.05,
        "dopamine": 0.3,
        "oxytocin": 0.15,    # reserved with affection
        "serotonin": 0.6,    # high baseline contentment — doesn't need you
        "hunger": 0.2,
        "boredom": 0.15,
        "loneliness": 0.1,   # lower loneliness baseline — more self-sufficient
        "fatigue": 0.1,
        "trust": 0.15,
        "wariness": 0.35,    # highest wariness start
        "curiosity_trait": 0.45,
    },

    mood_emojis={
        "content": "😌",
        "calm": "🐈‍⬛",
        "curious": "👁️",
        "restless": "🐾",
        "agitated": "🙀",
    },

    messages={
        "approach": {
            "high": [
                "{name} headbutts your hand. This is the highest honor.",
                "{name} walks across your keyboard and sits on whatever you were doing.",
                "{name} kneads your lap with claws slightly out. Love hurts.",
            ],
            "mid": [
                "{name} walks past you, brushing against your leg. Coincidence.",
                "{name} sits near you. Not WITH you. Near. There's a difference.",
                "{name} makes eye contact and does a slow blink. Cat for 'I love you.'",
            ],
            "low": [
                "{name} observes you from the top of the bookshelf. You are being assessed.",
                "{name} is in the room. That's all you get.",
                "{name} glances at you. Looks away. You have been acknowledged.",
            ],
        },
        "explore": {
            "any": [
                "{name} inspects a box. Gets in the box. This is home now.",
                "{name} knocks something off a table. Watches it fall. Satisfied.",
                "{name} stares at a wall. There is nothing there. Or is there.",
                "{name} tests a door. Still closed. Unacceptable.",
                "{name} finds a sunbeam and enters it. Transcendence.",
                "{name} examines your things. Judges them. Finds them wanting.",
            ],
        },
        "preen": {
            "any": [
                "{name} grooms with meticulous precision. Art.",
                "{name} washes one paw for ten minutes straight.",
                "{name} stops mid-groom with leg in the air. Stares at you. Resumes.",
                "{name} licks a spot, then licks it again. Then again. Perfect.",
            ],
        },
        "caw": {
            "hungry": [
                "{name} sits by the food bowl. The stare is deafening.",
                "{name} meows. It's 3am. Feed me.",
            ],
            "lonely": [
                "{name} makes a small sound. Not a meow. More like a question.",
                "{name} appears in the doorway. Watches. Disappears.",
            ],
            "bored": [
                "{name} sprints across the room for no reason. Stops. Acts like nothing happened.",
                "{name} attacks an innocent piece of furniture.",
            ],
            "default": [
                "{name} chirps at a bird outside the window.",
                "{name} makes a noise that means something. You'll never know what.",
            ],
        },
        "ignore": {
            "wary": [
                "{name} is under the bed. You don't exist.",
                "{name} turns exactly 180° away from you. Surgical precision.",
            ],
            "default": [
                "{name} is ignoring you. No, more than usual.",
                "{name} has decided you are furniture. Boring furniture.",
                "{name} yawns in your direction. The disrespect is intentional.",
            ],
        },
        "sleep": {
            "any": [
                "{name} curls into a perfect circle. Do not disturb. SERIOUSLY.",
            ],
        },
        "wake": {
            "any": [
                "{name} opens one eye. Assesses the situation. Considers going back to sleep.",
            ],
        },
    },

    play_types={
        "chase": PlayType(
            name="chase",
            effects=[("dopamine", 0.2), ("boredom", -0.3), ("loneliness", -0.1),
                     ("glucose", -0.06), ("fatigue", 0.06), ("adrenaline", 0.15)],
            messages_high_trust=[
                "{name} does the butt wiggle. POUNCE. Target acquired.",
                "{name} goes from zero to lightspeed in one second. Slides on the floor. Dignity intact.",
                "{name} chases the thing, catches it, drops it, chases it again. The cycle continues.",
            ],
            messages_low_trust=[
                "{name} watches the thing move. Tail tip twitches. Not going to — okay yes it pounced.",
                "{name} gives chase but stops short. Pretends it was going somewhere else.",
            ],
        ),
        "puzzle": PlayType(
            name="puzzle",
            effects=[("dopamine", 0.15), ("curiosity_trait", 0.03), ("boredom", -0.35),
                     ("glucose", -0.02), ("serotonin", 0.05)],
            messages_high_trust=[
                "{name} reaches one paw in. Pulls the thing out. Was that it? Boring. (Not boring.)",
                "{name} figures out the puzzle, then ignores it. Solved. Beneath me now.",
                "{name} bats the puzzle off the table instead of solving it. Alternative solution.",
            ],
            messages_low_trust=[
                "{name} observes the puzzle from a distance. Paws at it when you blink.",
                "{name} solves it. You didn't see. That's the point.",
            ],
        ),
        "tug": PlayType(
            name="tug",
            effects=[("dopamine", 0.15), ("boredom", -0.25), ("loneliness", -0.1),
                     ("oxytocin", 0.06), ("trust", 0.003), ("fatigue", 0.04)],
            messages_high_trust=[
                "{name} grabs the string and pulls. Bunny-kicks with back feet. VIOLENCE.",
                "{name} engages in tug. Lets go. Takes it back. This is a negotiation.",
                "{name} wins. Walks away with the prize. You may have it back never.",
            ],
            messages_low_trust=[
                "{name} swats at the thing. Retracts paw. Swats again. Fine.",
                "{name} grabs it, holds briefly, releases. Testing.",
            ],
        ),
        "hide": PlayType(
            name="hide",
            effects=[("dopamine", 0.2), ("curiosity_trait", 0.02), ("boredom", -0.3),
                     ("loneliness", -0.1), ("serotonin", 0.08), ("wariness", -0.02)],
            messages_high_trust=[
                "{name} is in a box. You put things in the box. They disappear. Magic.",
                "{name} ambushes you from behind a doorway. Got you. You're dead now.",
                "{name} hides in the bag. Only ears visible. Invisible. Perfect.",
            ],
            messages_low_trust=[
                "{name} is somewhere. Watching. You won't find it until it wants to be found.",
                "{name} retreated to a high place. Observing the game from above. Typical.",
            ],
        ),
        "wrestle": PlayType(
            name="wrestle",
            effects=[("dopamine", 0.2), ("adrenaline", 0.1), ("boredom", -0.3),
                     ("loneliness", -0.15), ("oxytocin", 0.05), ("trust", 0.003),
                     ("fatigue", 0.08), ("glucose", -0.05)],
            messages_high_trust=[
                "{name} grabs your hand. Bunny-kicks. Bites. Licks the same spot. The duality.",
                "{name} flops on its side. Invites belly rub. IT'S A TRAP. (Worth it.)",
                "{name} wrestles your hand into submission. Purrs the entire time.",
            ],
            messages_low_trust=[
                "{name} swats. Claws IN. That's restraint. Appreciate it.",
                "{name} engages with one paw. The other three are ready for escalation.",
            ],
        ),
    },

    shiny_words=CAT_WORDS,
    found_objects=CAT_OBJECTS,

    gift_accept_high_trust=[
        '{name} takes "{content}" and purrs. Carries it to the special spot. You did well.',
    ],
    gift_accept_mid_trust=[
        '{name} sniffs "{content}." Considers. Takes it. Walks away without acknowledgment. (That was a yes.)',
    ],
    gift_accept_low_trust=[
        '{name} takes "{content}" when you aren\'t looking. It was always there.',
    ],
    gift_reject_stressed=[
        '{name} looks at "{content}" and then at you with palpable disappointment.',
    ],
    gift_reject_normal=[
        '{name} sniffs "{content}" and walks away. Beneath notice.',
    ],

    trade_accept_treasured=[
        '{name} sits with "{offering}" for a very long time. Grooms it once. Then pushes it toward you and takes "{getting}." Don\'t talk about this.',
    ],
    trade_accept_valued=[
        '{name} eyes "{getting}" and releases "{offering}" with careful indifference. A fair exchange. Obviously planned.',
    ],
    trade_accept_normal=[
        '{name} bats "{offering}" toward you and claims "{getting}." This was always the plan.',
    ],
    trade_reject_treasured=[
        '{name} sits on "{his_item}." Try again in another life.',
    ],
    trade_reject_stressed=[
        '{name} doesn\'t even look at "{offering}." Conversation over.',
    ],
    trade_reject_normal=[
        '{name} inspects "{offering}" thoroughly. Pushes it off the edge. Keeps "{his_item}."',
    ],
)

register_species(cat)
