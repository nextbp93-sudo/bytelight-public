"""Create shared pet, audit, and private OAuth tables."""
from alembic import op
import sqlalchemy as sa

revision = "0001_shared_pet_and_oauth"
down_revision = None
branch_labels = None
depends_on = None

def upgrade():
    op.create_table("pet_state", sa.Column("id",sa.Integer,primary_key=True), sa.Column("state",sa.JSON,nullable=False), sa.Column("version",sa.Integer,nullable=False), sa.Column("last_tick_at",sa.DateTime(timezone=True),nullable=False), sa.Column("updated_at",sa.DateTime(timezone=True),nullable=False))
    op.create_table("activity", sa.Column("id",sa.Integer,primary_key=True), sa.Column("occurred_at",sa.DateTime(timezone=True),nullable=False), sa.Column("source",sa.String(16),nullable=False), sa.Column("action",sa.String(64),nullable=False), sa.Column("summary",sa.Text,nullable=False), sa.Column("details",sa.JSON,nullable=False))
    op.create_table("oauth_client", sa.Column("client_id",sa.String(128),primary_key=True), sa.Column("redirect_uris",sa.JSON,nullable=False), sa.Column("scopes",sa.String(256),nullable=False), sa.Column("created_at",sa.DateTime(timezone=True),nullable=False))
    op.create_table("oauth_code", sa.Column("code_hash",sa.String(64),primary_key=True), sa.Column("client_id",sa.String(128),nullable=False), sa.Column("redirect_uri",sa.Text,nullable=False), sa.Column("code_challenge",sa.String(256),nullable=False), sa.Column("scopes",sa.String(256),nullable=False), sa.Column("expires_at",sa.DateTime(timezone=True),nullable=False), sa.Column("used",sa.Boolean,nullable=False))
    op.create_index("ix_oauth_code_client_id","oauth_code",["client_id"])
    op.create_table("oauth_token", sa.Column("token_hash",sa.String(64),primary_key=True), sa.Column("token_type",sa.String(16),nullable=False), sa.Column("client_id",sa.String(128),nullable=False), sa.Column("scopes",sa.String(256),nullable=False), sa.Column("expires_at",sa.DateTime(timezone=True),nullable=False), sa.Column("revoked",sa.Boolean,nullable=False))
    op.create_index("ix_oauth_token_client_id","oauth_token",["client_id"])
def downgrade():
    op.drop_table("oauth_token"); op.drop_table("oauth_code"); op.drop_table("oauth_client"); op.drop_table("activity"); op.drop_table("pet_state")
