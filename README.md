# Corvid Den (private shared pet)

This keeps the original Corvid engine by **Raze NotGreg** intact and puts a private, shared “Den” around it. The same one pet is seen by the phone web app and by the MCP tools. Nothing here sends pet data to analytics, advertising, or an AI API.

> Private personal project only. The source snapshot has no license file; do not publish it or submit it to an app store without resolving permission and licensing first.

## Start it on Windows

1. Open PowerShell in this folder.
2. Run `./setup_windows.ps1` once. It creates a private `.env` file and asks for your passphrase.
3. Run `./start_dev.ps1`.
4. Open `http://127.0.0.1:8000`, unlock the Den, choose a species and a name.

The first version uses SQLite, a tiny database file on this computer at `data/corvid.db`. Your old `state/crow.json` can be brought in by calling `pet_service.migrate_json("state/crow.json")` from a one-time maintenance shell; a friendly import button is deliberately not exposed in the everyday pet UI.

## iPhone install

When the Den has a private HTTPS address, open it in Safari on the iPhone, tap **Share**, then **Add to Home Screen**. It works as a small installed web app. It has an offline loading shell, but pet interactions need the server because there is exactly one shared pet.

## Lifecycle and backups

Run the scheduler as one process: `.venv\Scripts\python -m corvid_service.scheduler`. It checks every five minutes. A database write lock and the stored `last_tick_at` ensure that concurrent workers cannot apply the same elapsed ticks twice. Backups are JSON from `GET /api/backup`; restore is `POST /api/backup/restore` after normal login and CSRF checks.

## Always-online hosting

Rook is designed to live on a private always-on host, so the iPhone PWA and ChatGPT can reach the same pet while this laptop is asleep or off. The hosted design uses PostgreSQL, a separate scheduler container, HTTPS, database migrations, encrypted transport, and a full private OAuth authorization-code/PKCE login for MCP.

Read [the deployment plan](docs/hosted-deployment.md) and [backup guide](docs/backup-and-restore.md). They are instructions for an approved future host only; no external deployment has been made.

## ChatGPT / MCP

The Streamable HTTP MCP endpoint is `/mcp`. It exposes only the listed pet tools: status, nest/history/activity, and deliberate care actions. It deliberately has no reset, delete, shell, filesystem, database-query, or code-execution tool.

Before connecting ChatGPT, deploy behind HTTPS and set `PUBLIC_BASE_URL` to that URL. The service provides OAuth discovery, dynamic client registration, authorization code + PKCE, short-lived access tokens, and refresh-token rotation. The local service is not publicly reachable.

## Hosting choices (stop before deployment)

1. **A small managed container with PostgreSQL** — roughly US$5–15/month; simplest reliable route for iPhone and ChatGPT, with HTTPS included by many hosts. Recommended once you approve a host.
2. **Your own always-on mini-PC/NAS with a private tunnel** — usually no new monthly hosting cost, but it must stay powered and patched; use a tunnel provider’s HTTPS and access controls.
3. **A VPS** — around US$5–10/month; maximum control, but you maintain the server, backups, updates, and firewall.

No account, domain, payment, or deployment has been created.

## Development checks

Run:

```powershell
.\.venv\Scripts\python -m pytest
.\.venv\Scripts\python -m ruff check .
```

## Credits

- Engine: Raze NotGreg
- Inspiration: Creatures (1996) by Cyberlife/Creature Labs
- Sprite art: Gemini (idle spritesheet)
- Named by: Miri
