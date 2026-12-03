"""Add private Web Push subscriptions."""
from alembic import op
import sqlalchemy as sa

revision = "0002_push_subscriptions"
down_revision = "0001_shared_pet_and_oauth"
branch_labels = None
depends_on = None

def upgrade():
    # The application also calls metadata.create_all() for fresh installs. A
    # Render pre-deploy can therefore encounter the table before Alembic has
    # recorded this revision, so make the migration safe in either order.
    inspector = sa.inspect(op.get_bind())
    if "push_subscription" not in inspector.get_table_names():
        op.create_table(
            "push_subscription",
            sa.Column("endpoint", sa.Text, primary_key=True),
            sa.Column("subscription", sa.JSON, nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        )

def downgrade():
    inspector = sa.inspect(op.get_bind())
    if "push_subscription" in inspector.get_table_names():
        op.drop_table("push_subscription")
