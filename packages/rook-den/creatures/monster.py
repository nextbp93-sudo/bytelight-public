"""Custom Monster — a keeper-authored creature, never a disguised cat."""

from .base import CreatureSpecies, PlayType, register_species


monster = CreatureSpecies(
    id="custom_monster",
    display_name="Custom Monster",
    emoji="👾",
    description="A singular little beast whose face and temperament belong entirely to them.",
    starting_chemistry={
        "glucose": 0.68, "cortisol": 0.08, "dopamine": 0.38,
        "oxytocin": 0.22, "serotonin": 0.48, "hunger": 0.2,
        "boredom": 0.12, "loneliness": 0.18, "fatigue": 0.1,
        "trust": 0.18, "wariness": 0.18, "curiosity_trait": 0.62,
    },
    mood_emojis={"content":"💜", "calm":"✨", "curious":"👀", "restless":"⚡", "agitated":"💢"},
    messages={
        "approach": {
            "high":["{name} barrels into you with complete confidence. You are theirs now.", "{name} folds close, all strange angles and warm trust."],
            "mid":["{name} creeps nearer and offers one experimental paw.", "{name} leans against you as though this happened accidentally."],
            "low":["{name} watches from a defensible heap of fluff.", "{name} shows exactly one tooth. It may be a greeting."],
        },
        "explore":{"any":["{name} investigates the room with several unnecessary little sniffs.", "{name} discovers a corner nobody else knew was suspicious."]},
        "preen":{"any":["{name} rearranges their fur, scales, feathers, or miscellaneous monster material."]},
        "caw":{"hungry":["{name} produces the unmistakable noise of an unfed cryptid."], "lonely":["{name} makes a small sound meant for their people."], "bored":["{name} emits a dramatic groan and becomes structurally inconvenient."], "default":["{name} makes a noise no field guide has successfully spelled."]},
        "ignore":{"wary":["{name} disappears behind a quantity of themselves."], "default":["{name} pretends not to hear you with theatrical precision."]},
        "sleep":{"any":["{name} collapses into an improbable sleeping shape."]},
        "wake":{"any":["{name} wakes one feature at a time."]},
    },
    play_types={
        "chase": PlayType("chase", [("dopamine",.25),("boredom",-.35),("loneliness",-.15),("glucose",-.07),("fatigue",.07)], ["{name} thunders after the target, delighted and magnificently undignified."], ["{name} gives chase, then checks whether you noticed."]),
        "puzzle": PlayType("puzzle", [("dopamine",.18),("curiosity_trait",.03),("boredom",-.4),("serotonin",.05)], ["{name} solves the puzzle by a method the puzzle did not authorize."], ["{name} studies the puzzle with enormous, suspicious concentration."]),
        "tug": PlayType("tug", [("dopamine",.22),("boredom",-.3),("loneliness",-.2),("oxytocin",.1),("trust",.004),("fatigue",.06)], ["{name} grabs on and becomes an immovable monster knot."], ["{name} tugs once, gently, then braces for another."]),
        "hide": PlayType("hide", [("dopamine",.2),("curiosity_trait",.02),("boredom",-.3),("loneliness",-.1)], ["{name} hides most of themselves. A wildly inadequate portion remains visible."], ["{name} vanishes somewhere close enough to keep watching you."]),
        "wrestle": PlayType("wrestle", [("dopamine",.25),("adrenaline",.12),("boredom",-.35),("loneliness",-.2),("oxytocin",.08),("trust",.005),("fatigue",.09)], ["{name} attacks with affection, teeth, and no coherent battle plan."], ["{name} offers a cautious paw-bap. Hostilities have begun."]),
    },
    shiny_words=["glimmer","snaggle","moonmilk","velvet","mischief","opal","spark","moss","goblin","luminous","wobble","feral","secret","thunder","pocket","strange","grotto","snuggle","fang","ribbon","cosmic","crumb","hex","marshmallow","rascal","shimmer","wild","button","noodle","oddity","burrow","gleam","whim","rumpus","mothlight","tiny","magnificent","nonsense","treasure","home"],
    found_objects=["a button with bite marks","a warm opal pebble","three inches of alarming ribbon","a bell that only monsters can hear","a very small spoon","a glittery bottle cap","one suspicious sock","a bent star charm","a tuft of impossible fur","a key to nothing obvious","a candy wrapper preserved as treasure","a marble full of moonlight","a feather of disputed origin","a tiny velvet pouch","a cork with teeth marks","a smooth piece of sea glass","a pompom liberated from somewhere","a bead shaped like an eye","a thimble containing one crumb","an unauthorized sticker"],
    gift_accept_high_trust=['{name} takes "{content}" and presses it close. It is part of the hoard now.'],
    gift_accept_mid_trust=['{name} inspects "{content}" from every available angle, then keeps it.'],
    gift_accept_low_trust=['{name} snatches "{content}" and retreats exactly two steps.'],
    gift_reject_stressed=['{name} nudges "{content}" away. Too much right now.'],
    gift_reject_normal=['{name} examines "{content}" and decides it does not spark monster joy.'],
    trade_accept_treasured=['{name} trades "{offering}" for "{getting}" with a long, solemn monster sigh.'],
    trade_accept_valued=['{name} swaps "{offering}" for "{getting}" and looks extremely pleased.'],
    trade_accept_normal=['{name} pushes over "{offering}" and claims "{getting}." Deal.'],
    trade_reject_treasured=['{name} hugs "{his_item}." Absolutely not.'],
    trade_reject_stressed=['{name} is not conducting monster commerce right now.'],
    trade_reject_normal=['{name} keeps "{his_item}" and gives "{offering}" one pitying glance.'],
)

register_species(monster)
