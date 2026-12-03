"""Add private outside-world photo offerings."""
from alembic import op
import sqlalchemy as sa

revision = "0004_outside_offerings"
down_revision = "0003_scheme_state"
branch_labels = None
depends_on = None

def upgrade():
    inspector = sa.inspect(op.get_bind())
    if "outside_offering" not in inspector.get_table_names():
        op.create_table("outside_offering", sa.Column("id",sa.Integer,primary_key=True), sa.Column("name",sa.String(80),nullable=False), sa.Column("note",sa.String(280),nullable=False), sa.Column("image_data",sa.Text,nullable=False), sa.Column("rook_name",sa.String(120),nullable=False), sa.Column("verdict",sa.Text,nullable=False), sa.Column("created_at",sa.DateTime(timezone=True),nullable=False))

def downgrade():
    if "outside_offering" in sa.inspect(op.get_bind()).get_table_names(): op.drop_table("outside_offering")
