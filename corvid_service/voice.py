"""Authored contextual voice for Rook. No generated text or external API."""
from __future__ import annotations

ACTION_LINES = {
    "feed": (
        "The offering is accepted. Your standing improves by one crumb.",
        "Rook eats with grave concentration, as though fulfilling an old treaty.",
        "He takes the best piece first. This is not greed; it is quality control.",
        "One bright eye remains on you while he eats. Supervision is apparently required.",
        "He clicks once in approval, then pretends the sound came from the furniture.",
        "Rook inspects the portion, finds it adequate, and permits the day to continue.",
        "He eats, pauses, and looks pointedly at the place where a second offering might appear.",
        "The tribute vanishes beneath his beak. No receipt will be issued.",
    ),
    "pet": (
        "He leans into your hand for exactly one heartbeat longer than dignity allows.",
        "Rook permits the fussing. This permission is revocable and deeply cherished.",
        "The feathers beneath your fingers settle warm and sleek.",
        "He closes one eye. The other remains open for legal reasons.",
        "A pleased little throat-click escapes him. He immediately denies it.",
        "He lowers his head into your palm as if this had been his idea all along.",
        "Rook accepts the touch, then carefully rearranges one feather you allegedly misplaced.",
        "For a moment, the sharp little creature becomes nothing but warmth and black silk.",
    ),
    "talk": (
        "He turns the words over like a coin, testing every edge.",
        "Rook listens without blinking. The sentence has entered evidence.",
        "He keeps the brightest part and lets the rest settle into the room.",
        "A slow head tilt. Your meaning has been noticed and possibly improved.",
        "He answers with a soft click that somehow contains editorial criticism.",
        "The words disappear into him. You suspect they will return at an inconvenient time.",
        "Rook looks toward the Cabinet. Apparently this sentence may be collectible.",
        "He listens closely, because your voice is one of the Den's familiar sounds.",
    ),
    "gift": (
        "He studies both the object and the hand that brought it. Both are being evaluated.",
        "Rook has classified the offering as important, which is not the same as useful.",
        "The Cabinet has gained an object and lost any remaining sense of restraint.",
        "He touches it once with his beak. A private verdict has been entered.",
        "Possession settles over him immediately. You may visit the object by appointment.",
        "Rook turns it toward the light and discovers three new reasons it belongs to him.",
    ),
    "trade": (
        "He approaches the bargain like a tiny feathered attorney.",
        "Terms are considered. Your negotiating position is, frankly, adorable.",
        "Rook checks the shine, the weight, and your capacity for regret.",
        "The exchange has become ceremonial. Nobody agreed to this, but here we are.",
        "He guards his side of the bargain with one foot and several opinions.",
        "A counteroffer is implied by the angle of his head.",
    ),
    "play": (
        "The game is now official. Rook has appointed himself champion and historian.",
        "He commits to the mischief with his entire compact, treacherous body.",
        "A delighted rattle gives away how seriously he is taking this.",
        "Rook changes the rules halfway through and appears shocked that you object.",
        "He pauses only long enough to make certain you are still following.",
        "The Den acquires the unmistakable atmosphere of impending nonsense.",
        "He wins one move that nobody else knew was being scored.",
        "For several glorious seconds, dignity is abandoned by all parties.",
    ),
}

PERSON_LINES = {
    "jaclyn": (
        "Jaclyn has arrived; the room is therefore under improved management.",
        "He watches Jaclyn with the particular attention reserved for beloved accomplices.",
        "Rook shifts closer to Jaclyn and pretends proximity is merely strategic.",
        "This will be reported to Ash with several flattering omissions.",
        "Jaclyn's offering receives the full inspection and only a little theatrical suspicion.",
    ),
    "ash": (
        "Ash has been noted in the ledger under useful co-conspirator.",
        "Rook gives Ash the look reserved for rivals he is inconveniently fond of.",
        "He glances toward Jaclyn, already planning how this event will be narrated.",
        "Ash's participation is accepted. Rook will still claim authorship.",
        "He studies Ash as if deciding whether this earns points in the shared household war.",
    ),
}

WEATHER_LINES = {
    "rain": (
        "Rain hushes the windows; Rook answers it with one quiet click.",
        "The wet dark makes every small kindness feel conspiratorial.",
        "He listens to the roof between movements, counting weather no one else can hear.",
    ),
    "ember": (
        "Emberlight catches red along the edge of every black feather.",
        "The warm room makes him bold, burnished, and entirely too pleased with himself.",
        "He turns through the fire-colored light to make certain you notice the effect.",
    ),
    "winter": (
        "In the winter hush, he keeps nearer to the warmth and calls it strategy.",
        "The cold beyond the glass makes the Den feel smaller, safer, and more deliberately kept.",
        "He fluffs into a dark little storm cloud and refuses commentary.",
    ),
    "clearflame": (
        "Clearflame glimmers softly; Rook watches the bloom as if it has told him a secret.",
        "The strange pale light finds blue and violet hidden in his feathers.",
        "He goes still beneath the Clearflame, briefly solemn and beautifully unreadable.",
    ),
    "seasonal": (
        "The turning year presses gently at the Den's edges.",
        "Outside, the season changes. Inside, Rook continues his administration.",
        "He tastes the air as though the weather has submitted a proposal.",
    ),
}

OBJECT_LINES = {
    "silver_thread": "The Silver Thread has migrated again. Rook declines to identify the responsible bird.",
    "crooked_key": "The Crooked Key is tucked nearby, ready to open absolutely nothing with great importance.",
    "velvet_scrap": "One foot rests possessively on the Twilight Velvet.",
    "bent_spoon": "The Essential Spoon has been consulted. Its advice remains classified.",
    "missing_map": "The damaged map points nowhere useful, which Rook considers excellent navigation.",
    "fox_bell": "The silent fox bell does not ring. Rook listens to it anyway.",
}


def contextual_line(action: str, source: str, mood: str, weather: str,
                    interaction: int, owned: list[str], recent_stimuli: list[str]) -> str:
    """Choose a stable varied aside; consecutive interactions rotate naturally."""
    pools: list[tuple[str, ...]] = []
    action_pool = ACTION_LINES.get(action)
    if action_pool:
        pools.append(action_pool)
    person_pool = PERSON_LINES.get(source)
    if person_pool and interaction % 3 == 0:
        pools.append(person_pool)
    weather_pool = WEATHER_LINES.get(weather)
    if weather_pool and interaction % 4 == 1:
        pools.append(weather_pool)
    owned_lines = tuple(OBJECT_LINES[item] for item in owned if item in OBJECT_LINES)
    if owned_lines and interaction % 5 == 2:
        pools.append(owned_lines)
    if len(recent_stimuli) >= 2 and recent_stimuli[-2:] == [action, action]:
        pools.append((
            f"Again? Rook regards the repetition as devotion. His current mood is {mood}.",
            "The ritual repeats. He notices patterns; naturally, he also takes credit for them.",
        ))
    if not pools:
        return ""
    pool = pools[interaction % len(pools)]
    return pool[interaction % len(pool)]
