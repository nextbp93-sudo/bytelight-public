"""Repair imported PostgreSQL sequences without scheduler races."""

from alembic import op
import sqlalchemy as sa


revision = "0009_repair_sequences"
down_revision = "0008_remove_failed_meepers_profiles"
branch_labels = None
depends_on = None


SEQUENCED_TABLES = (
    "pet_state",
    "activity",
    "scheme_state",
    "outside_offering",
    "nest_egg",
    "pet_media",
)


def upgrade():
    bind = op.get_bind()
    if bind.dialect.name != "postgresql":
        return
    tables = set(sa.inspect(bind).get_table_names())
    present = [table for table in SEQUENCED_TABLES if table in tables]
    if present:
        # The lifecycle scheduler can write activity while the web service's
        # pre-start migration runs. Hold these tables until every counter is
        # synchronized so no writer can claim the same integer mid-repair.
        bind.execute(sa.text("LOCK TABLE " + ", ".join(present) + " IN ACCESS EXCLUSIVE MODE"))
    for table in present:
        bind.execute(sa.text(
            f"SELECT setval(pg_get_serial_sequence('{table}', 'id'), "
            f"COALESCE((SELECT MAX(id) FROM {table}), 1), "
            f"EXISTS (SELECT 1 FROM {table}))"
        ))


def downgrade():
    pass
