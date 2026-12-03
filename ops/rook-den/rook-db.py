"""Run Rook's PostgreSQL maintenance as the rook service account."""

from datetime import datetime, timedelta, timezone
import os
from pathlib import Path
import pwd
import re
import subprocess
import sys
from tempfile import NamedTemporaryFile
from urllib.parse import parse_qs, unquote, urlsplit


BACKUPS = Path("/var/backups/rook-den")
PG_BIN = Path("/usr/lib/postgresql/18/bin")
BACKUP_NAME = re.compile(r"rook-\d{8}T\d{6}Z\.dump")


def database_env():
    url = urlsplit(os.environ["DATABASE_URL"])
    if url.scheme not in {"postgres", "postgresql"} or not url.hostname or not url.path:
        raise ValueError("Rook needs a PostgreSQL connection URL")
    env = os.environ.copy()
    del env["DATABASE_URL"]
    env.update(
        PGHOST=url.hostname,
        PGPORT=str(url.port or 5432),
        PGUSER=unquote(url.username or "rook"),
        PGPASSWORD=unquote(url.password or ""),
        PGDATABASE=unquote(url.path.removeprefix("/")),
    )
    for option in ("sslmode", "sslrootcert", "sslcert", "sslkey", "connect_timeout"):
        values = parse_qs(url.query).get(option)
        if values:
            env[f"PG{option.upper().replace('_', '')}"] = values[-1]
    return env


def pg(tool, *args, env=None, quiet=False):
    subprocess.run(
        [PG_BIN / tool, *args],
        env=env,
        stdout=subprocess.DEVNULL if quiet else None,
        check=True,
    )


def archive(name):
    if not BACKUP_NAME.fullmatch(name):
        raise ValueError("Invalid Rook backup basename")
    path = BACKUPS / name
    if path.is_symlink() or not path.is_file():
        raise ValueError("Rook backup does not exist as a regular file")
    return path


def backup():
    now = datetime.now(timezone.utc)
    target = BACKUPS / now.strftime("rook-%Y%m%dT%H%M%SZ.dump")
    with NamedTemporaryFile(dir=BACKUPS, prefix=".rook-") as tmp:
        pg("pg_dump", "--format=custom", "--no-owner", "--no-privileges", "--file", tmp.name,
           env=database_env())
        pg("pg_restore", "--list", tmp.name, quiet=True)
        # A link publishes the finished file atomically and fails on a timestamp collision.
        os.link(tmp.name, target)
    print(f"Rook backup written: {target.name}")
    cutoff = (now - timedelta(days=14)).timestamp()
    for path in BACKUPS.iterdir():
        if BACKUP_NAME.fullmatch(path.name) and not path.is_symlink() and path.is_file():
            if path.stat().st_mtime < cutoff:
                path.unlink(missing_ok=True)


def restore(name):
    # Render the whole archive before opening a transaction on the live database.
    # Replacing the application schema also removes objects added after the dump.
    with NamedTemporaryFile(prefix="rook-restore-", suffix=".sql") as sql:
        pg("pg_restore", "--schema=public", "--no-owner", "--no-privileges",
           "--file", sql.name, archive(name))
        pg("psql", "--no-psqlrc", "--single-transaction", "--set=ON_ERROR_STOP=1",
           "--command", "DROP SCHEMA public CASCADE; CREATE SCHEMA public;",
           "--file", sql.name, env=database_env())


def main(args):
    if pwd.getpwuid(os.geteuid()).pw_name != "rook":
        raise ValueError("Rook database maintenance must run as rook")
    if args == ["backup"]:
        backup()
    elif len(args) == 2 and args[0] == "check":
        pg("pg_restore", "--list", archive(args[1]), quiet=True)
    elif len(args) == 2 and args[0] == "restore":
        restore(args[1])
    else:
        raise ValueError("Unknown Rook database maintenance operation")


if __name__ == "__main__":
    main(sys.argv[1:])
