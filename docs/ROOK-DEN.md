# Rook's Den on a Bytelight host

Rook lives in this repository at `packages/rook-den`, but runs as an
independent service. That boundary is deliberate: Rook and Bytelight can share
one VM and one hosting bill without sharing processes, secrets, databases, or
failure modes.

## Native Linux shape

- `/opt/bytelight` — the existing Bytelight release.
- `/opt/rook-den/current` — Rook's checked release.
- `/opt/rook-den/venv` — Rook's Python environment.
- `/etc/rook-den/rook-den.env` — owner passphrase and database/session secrets;
  mode `0640` with owner `root` and group `rook`, never committed.
- local PostgreSQL database `rook` — listens only on the host.
- `rook-den.service` — web/PWA/API/MCP on loopback port 8000.
- `rook-den-scheduler.service` — the single five-minute lifecycle scheduler.
- `rook-den-backup.timer` — daily custom-format PostgreSQL dump with 14-day
  retention.

The unit files and backup helper are in `ops/rook-den`. Both Rook processes run
as an unprivileged `rook` user with memory ceilings so a pet failure cannot take
the companion house down.

## HTTPS door

Keep port 8000 on loopback and publish it through the host's existing HTTPS
layer. A second Tailscale Serve/Funnel HTTPS port is a simple zero-extra-hosting
option when a public OAuth/MCP callback is needed. Set `PUBLIC_BASE_URL` to the
exact external HTTPS origin, including a non-default port when one is used.

Rook serves from `/`, so give it its own origin or HTTPS port rather than a path
such as `/rook`.

## First deployment

1. Install Python 3.12 venv support and PostgreSQL from the host distribution.
2. Create the unprivileged `rook` OS user, the `rook` PostgreSQL role/database,
   `/opt/rook-den`, `/etc/rook-den`, and `/var/backups/rook-den`.
3. Copy only tracked source into `/opt/rook-den/current`, build the venv, and
   install `packages/rook-den/requirements.txt`.
4. Write `/etc/rook-den/rook-den.env` with `DATABASE_URL`, `OWNER_PASSPHRASE`,
   `SESSION_SECRET`, `PUBLIC_BASE_URL`, and `PRODUCTION=true`. Set
   `FRAME_ANCESTORS` to the exact Bytelight HTTPS origin when the phone's
   built-in Rook room should embed the Den. In Bytelight's environment, set
   `ROOK_DEN_ORIGIN` to the Den's HTTPS origin so Bytelight can load that frame.
   Use origins without trailing slashes, including the Den's port where
   applicable. The phone opens the Den on port 8443 of the Bytelight host.
5. Restore the last verified PostgreSQL dump before starting the services.
6. Install and enable the three units and the backup timer.
7. Verify `/health`, sign in, inspect Rook's state, run one scheduler cycle, and
   create a fresh dump before retiring an older host.

Do not delete the older host merely because this service starts. Keep it
suspended until the restored pet, history, rooms, mobile PWA, scheduler, and a
fresh backup are all verified.
