"""Give every creature an independent profile and data boundary.

Existing installations become a one-creature household whose first profile is
Rook. No pet state or history is rewritten; rows are only labelled with the
profile they already belonged to.
"""
from alembic import op
import sqlalchemy as sa

revision = "0007_monster_household"
down_revision = "0006_pet_media"
branch_labels = None
depends_on = None

SCHEME_KINDS = {
    2: "tug",
    3: "evidence",
    4: "flight",
    5: "photo_cases",
    6: "thread",
    7: "odds",
    8: "market",
}


def _columns(table):
    return {column["name"] for column in sa.inspect(op.get_bind()).get_columns(table)}


def upgrade():
    tables = set(sa.inspect(op.get_bind()).get_table_names())
    if "pet_profile" not in tables:
        op.create_table(
            "pet_profile",
            sa.Column("id", sa.String(40), primary_key=True),
            sa.Column("name", sa.String(40), nullable=False),
            sa.Column("keeper_names", sa.JSON(), nullable=False),
            sa.Column("theme", sa.JSON(), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        )
    exists=op.get_bind().execute(sa.text("SELECT 1 FROM pet_profile WHERE id='rook'")).first()
    if not exists:
        profiles=sa.table("pet_profile",
            sa.column("id",sa.String),sa.column("name",sa.String),
            sa.column("keeper_names",sa.JSON),sa.column("theme",sa.JSON),
            sa.column("created_at",sa.DateTime(timezone=True)),sa.column("updated_at",sa.DateTime(timezone=True)))
        from datetime import datetime, timezone
        now=datetime.now(timezone.utc)
        op.bulk_insert(profiles,[{"id":"rook","name":"Rook","keeper_names":["Jaclyn","Ash"],"theme":{},"created_at":now,"updated_at":now}])

    for table in ("pet_state", "activity", "outside_offering", "nest_egg"):
        if table in tables and "profile_id" not in _columns(table):
            with op.batch_alter_table(table) as batch:
                batch.add_column(sa.Column("profile_id", sa.String(40), nullable=True))
            op.execute(sa.text(f"UPDATE {table} SET profile_id='rook' WHERE profile_id IS NULL"))
            with op.batch_alter_table(table) as batch:
                batch.alter_column("profile_id", nullable=False)
                batch.create_index(f"ix_{table}_profile_id", ["profile_id"])
    if "pet_state" in tables:
        with op.batch_alter_table("pet_state") as batch:
            batch.create_unique_constraint("uq_pet_state_profile_id", ["profile_id"])

    if "scheme_state" in tables:
        columns = _columns("scheme_state")
        with op.batch_alter_table("scheme_state") as batch:
            if "profile_id" not in columns:
                batch.add_column(sa.Column("profile_id", sa.String(40), nullable=True))
            if "scheme_kind" not in columns:
                batch.add_column(sa.Column("scheme_kind", sa.String(32), nullable=True))
        op.execute(sa.text("UPDATE scheme_state SET profile_id='rook' WHERE profile_id IS NULL"))
        for old_id, kind in SCHEME_KINDS.items():
            op.execute(sa.text("UPDATE scheme_state SET scheme_kind=:kind WHERE id=:id AND scheme_kind IS NULL").bindparams(kind=kind, id=old_id))
        op.execute(sa.text("UPDATE scheme_state SET scheme_kind='legacy' WHERE scheme_kind IS NULL"))
        with op.batch_alter_table("scheme_state") as batch:
            batch.alter_column("profile_id", nullable=False)
            batch.alter_column("scheme_kind", nullable=False)
            batch.create_index("ix_scheme_state_profile_id", ["profile_id"])
            batch.create_index("ix_scheme_state_scheme_kind", ["scheme_kind"])
            batch.create_unique_constraint("uq_scheme_state_profile_kind", ["profile_id", "scheme_kind"])

    if "pet_media" in tables:
        # The original table used kind as its primary key. Rebuilding it is the
        # portable way to permit the same slot for several creatures.
        op.create_table(
            "pet_media_household",
            sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column("profile_id", sa.String(40), nullable=False),
            sa.Column("kind", sa.String(16), nullable=False),
            sa.Column("mime", sa.String(64), nullable=False),
            sa.Column("data", sa.Text(), nullable=False),
            sa.Column("size", sa.Integer(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
            sa.UniqueConstraint("profile_id", "kind", name="uq_pet_media_profile_kind"),
        )
        op.execute(sa.text(
            "INSERT INTO pet_media_household (profile_id, kind, mime, data, size, updated_at) "
            "SELECT 'rook', kind, mime, data, size, updated_at FROM pet_media"
        ))
        op.drop_table("pet_media")
        op.rename_table("pet_media_household", "pet_media")
        op.create_index("ix_pet_media_profile_id", "pet_media", ["profile_id"])


def downgrade():
    raise RuntimeError("Monster household migrations preserve independent lives and cannot be safely collapsed automatically.")
