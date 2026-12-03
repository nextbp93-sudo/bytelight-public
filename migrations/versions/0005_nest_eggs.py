"""Add private gifted eggs and their eventual hatchlings."""
from alembic import op
import sqlalchemy as sa

revision = "0005_nest_eggs"
down_revision = "0004_outside_offerings"
branch_labels = None
depends_on = None


def upgrade():
    if "nest_egg" not in sa.inspect(op.get_bind()).get_table_names():
        op.create_table(
            "nest_egg",
            sa.Column("id", sa.Integer, primary_key=True),
            sa.Column("gift_from", sa.String(80), nullable=False),
            sa.Column("note", sa.String(280), nullable=False),
            sa.Column("image_data", sa.Text, nullable=False),
            sa.Column("placed_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("hatch_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("creature_key", sa.String(40), nullable=False),
            sa.Column("hatched_at", sa.DateTime(timezone=True), nullable=True),
        )


def downgrade():
    if "nest_egg" in sa.inspect(op.get_bind()).get_table_names():
        op.drop_table("nest_egg")
