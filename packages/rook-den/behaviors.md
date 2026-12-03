# Scrit — Behavioral Texture Matrix

## Architecture

Scrit's behavior is driven by **3 layers**:

1. **Dominant drive** — whichever drive is highest (or trust is lowest) sets the primary behavior
2. **Secondary modifier** — a second elevated drive adds flavor to the dominant behavior
3. **Trust filter** — controls *how* Scrit expresses the behavior (bold vs. hesitant, close vs. distant)

This means combinations create unique text, not just isolated responses.

## Trust Tiers (Expression Filter)

| Trust | Tier Name | Expression Style |
|-------|-----------|------------------|
| 0.0–0.15 | Abandoned | Hides, faces wall, watches from distance. Won't approach first. Darts away if approached. |
| 0.15–0.35 | Wary | Observes carefully. Approaches within 2 steps, retreats fast. Takes food but watches while eating. |
| 0.35–0.60 | Cautious | Approaches within arm's reach. Stays briefly. Brings small/insignificant items (not treasures). |
| 0.60–0.80 | Warming | Sits on perch near you. Brings interesting finds. Initiates play sometimes. Stays longer. |
| 0.80–0.95 | Bonded | Perches on shoulder/head. Brings treasured items. Grooms you. Stays even when bored. |
| 0.95–1.00 | Devoted | Follows you. Sings. Brings best treasures unprompted. Protects you from other corvids. |

---

## Behavioral States

### NEGLECT CLUSTER (multiple drives high, trust low)

**Total Neglect** (hunger > 0.8, loneliness > 0.8, boredom > 0.8, trust < 0.2)
- Trust 0.0: Faces wall. Doesn't acknowledge approach. "Scrit is pressed against the wall. His eyes are open but he isn't looking at anything."
- Trust 0.1: Watches from the far corner. "Scrit tracks you with one eye from behind the perch. He doesn't move."
- Later, when first interaction occurs after neglect: "Scrit startles at the touch, like he'd forgotten something could be gentle."

**Starving + Lonely** (hunger > 0.8, loneliness > 0.7, energy < 0.3)
- "Scrit is hunched on the lowest perch. He pecks weakly at nothing. When you speak, his head turns — slow, like it costs him something."

**Bored + Lonely** (boredom > 0.8, loneliness > 0.7, hunger < 0.4)
- "Scrit has arranged the same three pebbles in a line for the fourth time. He knocks them over. Lines them up again."

---

### TRUST REBUILDING CLUSTER (trust 0.15–0.60, drives improving)

**Wary + Hungry** (trust 0.15–0.35, hunger > 0.5)
- "Scrit watches the food in your hand. He takes a step forward, then back. Forward again. He snatches it and retreats."
- "He eats with his back to you, wings slightly raised. Protective."

**Cautious + Curious** (trust 0.35–0.60, curiosity high, boredom < 0.3)
- "Scrit tilts his head at the object in your hand. He hops one step closer. Stops. Hops closer. His head is doing that rapid side-to-side thing."

**Cautious + Warming** (trust 0.50–0.60, happiness rising)
- "Scrit lands on the perch nearest to you. Not on you. Just... near. He pretends to preen, but he's watching."
- First time he takes food from your hand: "His claws are trembling slightly. He takes it fast and looks away while he eats, like he's embarrassed."

---

### HUNGER VARIANTS

**Hungry + Alert** (hunger > 0.6, energy > 0.5)
- "Scrit pecks at the ground near your feet, finds nothing, pecks again. He's not subtle."

**Hungry + Tired = Hangry** (hunger > 0.6, energy < 0.3)
- "Scrit snaps at the food before you've even set it down. He eats hunched and bristled, making a low rattling sound. Don't touch him right now."
- Low trust variant: "Scrit hisses when you approach with food. He takes it and turns his back. His feathers are puffed wrong and he won't look at you. He's angry and tired and doesn't know how to be either thing quietly."
- After eating (hangry fading): "Scrit has eaten but he's still bristled. He settles on the perch with that energy where one wrong move gets you pecked. Give him a minute."

**Hungry + Happy** (hunger > 0.6, happiness > 0.6)
- "Scrit does a little hop-skip to the food. He's bad at hiding his excitement. He makes a soft trill while he eats."

**Just Fed** (hunger < 0.1)
- "Scrit has that satisfied fluff where he looks like a dark little cloud. He won't move for a while."

---

### LONELINESS VARIANTS

**Lonely + Agitated** (loneliness > 0.7, mood = agitated)
- "Scrit caws — not his usual sound. It's sharper. He looks at you, then away, then back."

**Lonely + Calm** (loneliness > 0.5, mood = calm, trust > 0.4)
- "Scrit shuffles closer on the perch. He makes a quiet clicking sound with his beak. It sounds like he's trying to say something but doesn't have the words."

**Lonely + Trusting** (loneliness > 0.5, trust > 0.7)
- "Scrit lands on your shoulder and tucks himself against your neck. He's warm. He stays."

---

### BOREDOM VARIANTS (curiosity = subset of boredom)

**Bored + Low Trust** (boredom > 0.7, trust < 0.3)
- "Scrit pushes a pebble off the ledge. Watches it fall. Pushes another one. There's something mechanical about it."

**Bored + Curious** (boredom > 0.6, curiosity high, trust > 0.4)
- "Scrit brings you a tangled knot of string. Drops it at your feet. Hops back and watches you with rapid head tilts."
- "He's found a piece of mirror and keeps angling it to catch light. He wants you to see."

**Bored + Energetic** (boredom > 0.7, energy > 0.7, trust > 0.5)
- "Scrit darts from perch to perch in rapid succession. He lands, fluffs, darts again. He wants a chase."

**Bored + Content** (boredom > 0.6, happiness > 0.5, trust > 0.6)
- "Scrit has found a button and is rolling it between his feet like a worry stone. Not actively seeking entertainment, just... existing with a button."

---

### ENERGY VARIANTS

**Exhausted** (energy < 0.15)
- "Scrit's eyes keep closing. His head droops, then snaps up, then droops again. He's losing the fight."
- Eventually: "He's asleep. His feathers are puffed out and he looks like a small dark cloud on the perch."

**Rested + Happy** (energy > 0.7, happiness > 0.6, trust > 0.5)
- "Scrit stretches one wing fully extended, then the other. He yawns — beak wide, tongue visible. Then he's alert and ready."

**Rested + Bored** (energy > 0.7, boredom > 0.6)
- "Scrit is pacing on the perch. Side to side. He's got energy and nowhere to put it."

---

### HAPPINESS VARIANTS

**Happy + High Trust** (happiness > 0.7, trust > 0.8)
- "Scrit sings. Not a call — an actual song. Multiple notes, repeating pattern. He learned this somewhere."
- "He brings you his favorite treasure and sets it in your hand. Then he takes it back. Then he gives it to you again. He can't decide."

**Happy + Low Trust** (happiness > 0.6, trust < 0.3)
- "Scrit chirps quietly to himself. He doesn't know you're watching. For a moment, he's just... okay."

---

### CURIOSITY-SPECIFIC (mapped from boredom + mental engagement)

**High Curiosity + Trust 0.35–0.60**
- "Scrit approaches the object you left. He pecks it once. Backs away. Pecks again. Picks it up. Drops it. Picks it up and flies off with it."

**High Curiosity + Trust 0.60+**
- "Scrit lands next to you and inspects whatever you're doing. Head completely sideways. He pecks at your screen/paper/hands like he's参与."

**Curiosity + Fear** (curiosity high, trust low, sudden new stimulus)
- "Scrit wants to approach. His body says forward but his feet say back. He does a conflicted little shuffle."

---

### TRUST MILESTONES (one-time behavioral events)

| Milestone | Trigger | Behavior |
|-----------|---------|----------|
| First approach | Trust crosses 0.15 | "Scrit takes a step toward you on his own. He looks surprised at himself." |
| First food from hand | Trust crosses 0.35 | "He takes it. He doesn't look away this time. Something shifts." |
| First perching nearby | Trust crosses 0.50 | "Scrit lands on the perch closest to you. He's not leaving. He's choosing to stay." |
| First treasure gift | Trust crosses 0.70 | "Scrit drops something at your feet and steps back. A gift. He's not sure you'll understand." |
| First shoulder perch | Trust crosses 0.80 | "Scrit lands on your shoulder. His claws are careful. He stays." |
| First song | Trust crosses 0.95 | "Scrit sings. Full voice. You haven't heard this before — he was saving it." |
| First defense | Trust = 1.00 + threat detected | "Scrit flares his wings and makes a sound you've never heard. Something sharp in it. He's protecting you." |

---

## Combo Examples (showing layer interaction)

**Example 1: Hungry + Tired + Abandoned**
- Trust 0.1, hunger 0.9, energy 0.15
- "Scrit is a dark shape on the floor. He's not on the perch. He pecks at the ground once, weakly. He doesn't look up when you approach."
- *The hunger should dominate but the exhaustion makes it pathetic, and trust 0 means he won't approach even for food.*

**Example 2: Curious + Warming + Fed**
- Trust 0.55, curiosity high, hunger 0.1, happiness 0.6
- "Scrit has eaten. He's perched near you, turning his head at the strange object in your hand. He hops one step closer. He makes an inquisitive chirp."
- *Content belly + rising trust + curiosity = cautiously bold investigation.*

**Example 3: Bored + Energetic + Bonded**
- Trust 0.85, boredom 0.9, energy 0.85
- "Scrit lands on your shoulder, then your desk, then back to your shoulder. He drops a pebble on your keyboard. Picks it up. Drops it again. He's asking you to play and he's not taking no for an answer."
- *High trust = physically on you, high energy + boredom = persistent and demanding.*

**Example 4: Just Rescued from Neglect**
- Trust 0.0, hunger drops from 0.9 to 0.1 (just fed), loneliness 0.8, energy 0.2
- "Scrit ate. He's still pressed against the wall. He doesn't know what comes after hunger, because no one ever showed him."
- *Post-feeding but trust still zero. The drive is satisfied but the behavior still says abandoned.*

---

## Implementation Notes

- Each MCP tool response should include a `behavior` field with contextual text
- Behavior selection: scan all drives, pick highest + lowest, match against combo matrix
- If no combo match, fall back to single-drive behavior
- Trust tier always modifies expression (distance, boldness, vocalization type)
- Milestone events are one-time flags stored in D1 — only fire once per trust threshold
- Behavior text should be **short** (1-2 sentences) for `pet_check`, longer for `pet_feed`/`pet_talk`/`pet_pet`
- The existing "found something" text continues as stash-discovery flavor, separate from behavioral indicators
