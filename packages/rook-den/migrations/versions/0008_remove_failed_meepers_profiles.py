"""Remove the failed Meepers creation attempts authorized by Jaclyn.

The first moving-portrait flow created a profile before its upload was
rejected. Jaclyn explicitly asked that every current Meepers profile be
removed so she can welcome one cleanly after the upload fix.
"""

from alembic import op
import sqlalchemy as sa


revision = "0008_remove_failed_meepers_profiles"
down_revision = "0007_monster_household"
branch_labels = None
depends_on = None


PROFILE_TABLES = (
    "pet_media",
    "scheme_state",
    "outside_offering",
    "nest_egg",
    "activity",
    "pet_state",
)


def upgrade():
    bind = op.get_bind()
    tables = set(sa.inspect(bind).get_table_names())
    if "pet_profile" not in tables:
        return

    for table in PROFILE_TABLES:
        if table in tables:
            bind.execute(sa.text(
                f"DELETE FROM {table} WHERE profile_id IN "
                "(SELECT id FROM pet_profile WHERE lower(name) = 'meepers')"
            ))
    bind.execute(sa.text("DELETE FROM pet_profile WHERE lower(name) = 'meepers'"))

    # Imports can leave PostgreSQL sequences behind existing integer IDs.
    # Repair them while the database is already in a controlled migration.
    if bind.dialect.name == "postgresql":
        for table in PROFILE_TABLES:
            if table in tables and "id" in {c["name"] for c in sa.inspect(bind).get_columns(table)}:
                bind.execute(sa.text(
                    f"SELECT setval(pg_get_serial_sequence('{table}', 'id'), "
                    f"COALESCE((SELECT MAX(id) FROM {table}), 1), "
                    f"EXISTS (SELECT 1 FROM {table}))"
                ))


def downgrade():
    raise RuntimeError("Deleted failed creation attempts cannot be reconstructed safely.")
