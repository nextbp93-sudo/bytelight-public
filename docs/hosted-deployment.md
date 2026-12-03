# Rook Den: always-online private deployment

This is a deployment plan, not a deployment. Nothing in this repository creates a host, domain, paid account, or public service.

## The hosted shape

Run three private containers on one always-on host:

1. `corvid` serves the PWA, private API, OAuth endpoints, and `/mcp` over HTTPS.
2. `scheduler` runs the life clock; the database lock prevents duplicate ticks if it restarts.
3. `postgres` holds the single authoritative pet, audit log, OAuth clients, authorization codes, and hashed tokens.

The host's HTTPS proxy is the only public door. PostgreSQL is never publicly exposed. Use the host's secret store for `POSTGRES_PASSWORD`, `OWNER_PASSWORD`, and `SESSION_SECRET`; never put them in Git or a container image.

## Before deployment

- Select and approve a hosting provider and its current monthly cost.
- Use a private HTTPS hostname, for example `rook.example.com`.
- Set `PUBLIC_BASE_URL` to that exact HTTPS URL.
- Set `PRODUCTION=true`; the app refuses a production start with SQLite or HTTP.
- Run `docker compose -f docker-compose.hosted.yml up -d` only on the approved host.
- Put a TLS reverse proxy in front of port 8000 and deny direct database access.
- Run `alembic upgrade head` on each release before starting the web service and scheduler.

## Connecting ChatGPT after hosting

1. Open ChatGPT's private MCP/app connection screen and enter `https://your-host/mcp`.
2. ChatGPT discovers the protected-resource and OAuth metadata.
3. It registers as a public client, opens the Den authorization page, and you enter the Den passphrase once.
4. The service verifies PKCE, gives ChatGPT a short-lived token, and exposes only the listed Rook tools.

## Backups and recovery

Create two independent backups: a daily PostgreSQL dump retained by the host, plus a periodic Corvid JSON backup from the authenticated `/api/backup` endpoint. Encrypt backups at rest if the host does not do so. Restoration is deliberate: restore PostgreSQL for a full service recovery, or use `/api/backup/restore` for a pet-state recovery. Test restoration on a non-production copy before relying on it.

## Operational rules

- One scheduler replica only. The database still prevents duplicate elapsed ticks.
- Update the OS, container base image, Python packages, and PostgreSQL regularly.
- Watch `/health` and keep an external uptime check that reveals no pet details.
- Rotate the owner passphrase and session secret if a device or secret might be compromised; this invalidates browser sessions and MCP access tokens.
