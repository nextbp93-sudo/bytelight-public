"""Let the keeper upload the pet's own face, idle loop, and call sound."""
from alembic import op
import sqlalchemy as sa

revision = "0006_pet_media"
down_revision = "0005_nest_eggs"
branch_labels = None
depends_on = None


def upgrade():
    if "pet_media" not in sa.inspect(op.get_bind()).get_table_names():
        op.create_table(
            "pet_media",
            sa.Column("kind", sa.String(16), primary_key=True),
            sa.Column("mime", sa.String(64), nullable=False),
            sa.Column("data", sa.Text, nullable=False),
            sa.Column("size", sa.Integer, nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        )


def downgrade():
    if "pet_media" in sa.inspect(op.get_bind()).get_table_names():
        op.drop_table("pet_media")
