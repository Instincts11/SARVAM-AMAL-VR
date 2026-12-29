"""contact queries

Revision ID: a41c7be20f56
Revises: e7fdad803694
Create Date: 2026-12-29 20:05:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

import app.models


# revision identifiers, used by Alembic.
revision: str = 'a41c7be20f56'
down_revision: Union[str, Sequence[str], None] = 'e7fdad803694'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'contact_queries',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('email', sa.String(length=320), nullable=False),
        sa.Column('message', sa.Text(), nullable=False),
        sa.Column('created_at', app.models.UTCDateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_contact_queries_created_at'), 'contact_queries', ['created_at'])


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f('ix_contact_queries_created_at'), table_name='contact_queries')
    op.drop_table('contact_queries')
