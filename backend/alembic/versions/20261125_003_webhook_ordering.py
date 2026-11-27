"""Track provider event timestamps to ignore stale billing webhooks.

Revision ID: 20261125_003
Revises: 20261125_002
"""
from alembic import op
import sqlalchemy as sa

revision = "20261125_003"
down_revision = "20261125_002"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("webhook_events", sa.Column("gateway_subscription_id", sa.String(length=100), nullable=True))
    op.add_column("webhook_events", sa.Column("event_created_at", sa.DateTime(timezone=True), nullable=True))
    op.create_index(
        "ix_webhook_events_gateway_subscription_id",
        "webhook_events",
        ["gateway_subscription_id"],
    )


def downgrade():
    op.drop_index("ix_webhook_events_gateway_subscription_id", table_name="webhook_events")
    op.drop_column("webhook_events", "event_created_at")
    op.drop_column("webhook_events", "gateway_subscription_id")
