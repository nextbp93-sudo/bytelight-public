"""Add persistent Rook schemes."""
from alembic import op
import sqlalchemy as sa

revision = "0003_scheme_state"
down_revision = "0002_push_subscriptions"
branch_labels = None
depends_on = None

def upgrade():
    inspector = sa.inspect(op.get_bind())
    if "scheme_state" not in inspector.get_table_names():
        op.create_table(
            "scheme_state",
            sa.Column("id", sa.Integer, primary_key=True),
            sa.Column("state", sa.JSON, nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        )

def downgrade():
    inspector = sa.inspect(op.get_bind())
    if "scheme_state" in inspector.get_table_names():
        op.drop_table("scheme_state")
