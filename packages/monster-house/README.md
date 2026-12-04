# Monster House

Monster House is the neutral, multi-creature sibling to Rook's Den. Each
creature owns its profile, room appearance, uploaded portrait or idle loop,
chemistry, treasures, and history. Meepers' Opal Grotto is the first authored
room, but the engine does not assume that every resident is Meepers—or Rook.

## Local development

```sh
python -m venv .venv
.venv/bin/pip install -r requirements.txt
MONSTER_HOUSE_SESSION_SECRET=dev-secret-change-me \
MONSTER_HOUSE_OWNER_PASSPHRASE=local-monsters \
.venv/bin/uvicorn monster_house.app:app --reload --port 8091
```

Open `http://127.0.0.1:8091`. The default local database is
`data/monster-house.db` and is intentionally ignored by Git.

## Boundaries

- No Rook records, lore, cases, rituals, relationships, or private history.
- Creature identity is data, never global replacement text.
- Every stateful row carries a profile id.
- Uploaded media is private and profile-scoped.
- A later shareable export can omit the Meepers seed without changing the
  engine.

