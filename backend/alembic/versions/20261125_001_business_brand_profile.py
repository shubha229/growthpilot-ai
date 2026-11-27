"""Add brand and platform preferences to business profiles.

Revision ID: 20261125_001
Revises: 20261124_001
"""
from alembic import op
import sqlalchemy as sa

revision = "20261125_001"
down_revision = "20261124_001"
branch_labels = None
depends_on = None


def _business_table_exists():
    return "businesses" in sa.inspect(op.get_bind()).get_table_names()


def upgrade():
    if not _business_table_exists():
        return
    existing = {column["name"] for column in sa.inspect(op.get_bind()).get_columns("businesses")}
    columns = [
        ("preferred_platforms", sa.Text()),
        ("brand_personality", sa.String(length=80)),
        ("brand_voice", sa.String(length=80)),
        ("competitors", sa.Text()),
        ("additional_info", sa.Text()),
    ]
    for name, column_type in columns:
        if name not in existing:
            op.add_column("businesses", sa.Column(name, column_type, nullable=True))


def downgrade():
    if not _business_table_exists():
        return
    existing = {column["name"] for column in sa.inspect(op.get_bind()).get_columns("businesses")}
    for name in ("additional_info", "competitors", "brand_voice", "brand_personality", "preferred_platforms"):
        if name in existing:
            op.drop_column("businesses", name)
