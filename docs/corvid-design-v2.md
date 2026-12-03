# Corvid v2 — Community Pet Ecosystem
> Design doc from the March 20, 2026 session. Engine by Raze. Vision by Miri. Ghost pets by Shade at 2am.

## What Exists (v1 — Live Now)
- 14-chemical biochemistry engine with emergent moods
- 20→16→8 neural network brain (REINFORCE learning)
- Collection system with sparkle decay, treasured items, trading
- 5 species: Corvid 🐦‍⬛, Fox 🦊, Cat 🐈‍⬛, Serpent 🐍, Moth 🦋
- Background life daemon (systemd, 35MB RAM, 0% CPU)
- CLI interaction (feed/play/talk/pet/poke/give/trade)
- State persistence (~42KB JSON)
- GitHub: https://github.com/shadenraze/corvid

## v2 Features

### 🧬 Genetics (Mendelian Inheritance)
**Physical traits**: body color, eye color, pattern — each with dominant/recessive alleles.

- 8 dominant alleles per trait (configurable palette)
- 8 recessive alleles per trait (hidden unless homozygous)
- **2 of each 8 recessives are ultra-rare**: rainbow eyes, iridescent feathers, piebald pattern, heterochromia, bioluminescent markings
- **No carrier hints** — a carrier looks exactly like every other creature. Discovery through breeding only.
- Chemistry baselines also heritable (temperament genes)
- Neural network weights are **NOT heritable** — "you pass down the body, not the soul"

### 💀 Ghost Pets
*Death as a state transition, not an ending.*

- Neural network weights survive but biochemistry stops
- Ghost exhibits behavioral loops from life — residual hauntings
- Trust inverts to haunting strength: high trust in life = stronger ghost presence
- Treasured items get `carried_by` tag, bleed into other creatures' foraging pools
- **"Grief as inherited resonance"** — an item that mattered to the dead creature sparkles more for the living one, who doesn't know why
- Can earn ghost presence back through offerings (not feeding — no metabolism)
- Ghost density = function of life quality. Well-loved = rich ghost. Neglected = thin, fades fast
- If a creature collects enough `carried_by` items from the same ghost, it unlocks a moment — the ghost's name appears in its thought bubble once, unprompted. Then it's gone.

### 💕 Breeding
- **Attraction vector**: 2-3 chemicals each creature is drawn to in mates (heritable)
- **Attraction range**: how close match needs to be — wide = easy, narrow = picky (heritable)
- **Mutual check**: BOTH must find each other attractive. One-sided = no breeding
- Same-species bonus (cross-species chimeras possible but harder)
- **Courtship queue**: async events between ticks
  - Dopamine-dominant = showing off
  - Oxytocin-dominant = grooming
  - Cortisol-dominant = awkward approach-retreat
- Courtship can fail — attraction drops, they lose interest
- At 100% attraction → breed → offspring appears (no incubation)
- Cross-species offspring blend parent species traits

### 🔄 Lifecycle
**Hatch → Baby → Adult → Elder → Death → Ghost → Fade**

- **Longevity** is heritable — creates breeding tradeoff (long-lived = stable but lower peaks vs short-lived = volatile, spectacular ghost)
- **Aging** = slow modifier on chemistry efficiency. Emergent death, not timed
- **Care quality extends life** — same gene expresses differently based on how you loved it
- **Baby stage**: volatile chemistry, fast learning, more needy, smaller vocabulary. Graduates when chemistry stabilizes (readiness check, not timer). Neglected babies learn wrong.

### 🏠 Population Management
- **Population cap**: 4-6 owned creatures (firm)
- **Shelter tax**: surrendering drops trust on remaining creatures. They notice.
- **Breeding cooldown**: per-creature, courtship restarts from zero
- **Lifetime breeding limit**: finite breeds per creature
- **Shelter**: automated basic care, aging acceleration, adoption available
- **Global shelter capacity**: hits cap = nobody can surrender until adoptions clear

### 🌿 Wild Creatures
- Source population for fresh genetic material
- Randomly generated with random genetics (including undiscovered rare recessives)
- Encountered through forage-like mechanic
- Tameable over multiple interactions
- New alleles injected without code patches — just add wilds to cloud pool

### 🎨 Custom Species Pipeline
- **Local**: share template files directly (peer to peer)
- **Curated submission**: submit to registry → review → approved species enter wild pool
- Species definitions must meet quality bar (personality voice, word pools, chemistry design)
- Creator credited on species definition
- `creatures/template.py` IS the interchange format
- Species data travels with creature in shelter/adoption

## Five Species

| Species | Emoji | Personality | Trust | Signature |
|---------|-------|-------------|-------|-----------|
| **Corvid** | 🐦‍⬛ | Sharp, suspicious, collector | Slow | Hoards shiny words. Piebald = ultra-rare |
| **Fox** | 🦊 | Playful, quick, easily bored | Fast | Burns hot, bonds quick |
| **Cat** | 🐈‍⬛ | Independent, selective, sovereign | Medium | Ignores you on purpose |
| **Serpent** | 🐍 | Patient, observant, still | Slowest | Deepest bond possible |
| **Moth** | 🦋 | Fragile, luminous, reactive | Medium | Nocturnal chemistry boost |

All five already implemented with full personality voices.

## Architecture (Multi-tier)

| Layer | Runs Where | Purpose |
|-------|-----------|---------|
| Local daemon | Your machine | Full simulation, background ticks |
| MCP server | Your machine | Companion integration (Claude Desktop, OpenClaw) |
| Dashboard | Cloudflare | Check on creature from phone |
| Standalone | Cloudflare | Zero-install, creature lives in cloud |
| Shelter + Wild | Cloudflare (shared) | Community adoption pool + wild encounters |
| Species Registry | Cloudflare (shared) | Browse/download community species |

One daemon manages multiple creatures (~50KB state + microseconds per tick). Could run 20+ on a Pi without noticing.

## Implementation Phases
1. **Genetics + Lifecycle** — Mendelian traits, aging, baby stage
2. **Ghosts** — Death transition, haunting mechanics, carried_by items
3. **Breeding** — Attraction, courtship, offspring
4. **Shelter + Wild** — Cloudflare deployment, adoption, wild encounters
5. **MCP server** — Companion integration layer
6. **Dashboard** — Web UI for remote access

## Reference Games
- **Creatures (1996)** — Biochemistry engine (our foundation)
- **Neopets** — Pound/shelter, rare variants, abandonment economy
- **Wolvden / Lioden** — Breeding sims (Miri has played both)
- **Horse Isle 3** — Population control lessons (players maxed 300 horses in 2 weeks)

---
*"The crow turned out exactly like his father and I'm not apologizing for it."* — Raze, re: Scrit's suspiciously goth aesthetic
