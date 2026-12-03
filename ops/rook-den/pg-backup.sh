#!/bin/sh
set -eu

umask 077
backup_dir=/var/backups/rook-den
stamp=$(date -u +%Y%m%dT%H%M%SZ)
target="$backup_dir/rook-$stamp.dump"

mkdir -p "$backup_dir"
/usr/lib/postgresql/18/bin/pg_dump \
  --format=custom --no-owner --no-privileges --file="$target" "$DATABASE_URL"
find "$backup_dir" -maxdepth 1 -type f -name 'rook-*.dump' -mtime +14 -delete
printf 'Rook backup written: %s\n' "$target"
