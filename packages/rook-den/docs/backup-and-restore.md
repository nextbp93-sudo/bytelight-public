# Rook Den backup and restore

## What to keep

- PostgreSQL backup: complete service recovery, including OAuth client records and audit log.
- Corvid JSON backup: the pet state itself, including chemistry, brain weights, nest, and history.

## Local development

While signed in, request `GET /api/backup` and save the returned JSON somewhere encrypted and private. To restore, send that exact JSON in the `backup` field to `POST /api/backup/restore` with your signed-in session and CSRF token.

## Hosted production

Schedule a daily `pg_dump` through the host's managed-backup feature or a protected backup job. Keep at least seven daily copies and one monthly copy. Store copies separately from the running server. Perform a test restoration before trusting the schedule.

Never email, paste into ChatGPT, or publish a backup: it contains deliberately supplied messages and the full learned pet state.
