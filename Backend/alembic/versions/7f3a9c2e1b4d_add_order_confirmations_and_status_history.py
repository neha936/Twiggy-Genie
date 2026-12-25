"""add order confirmations and status history

Revision ID: 7f3a9c2e1b4d
Revises: fb62c5fdbc36
Create Date: 2026-12-26 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = '7f3a9c2e1b4d'
down_revision: Union[str, None] = 'fb62c5fdbc36'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'orders',
        sa.Column(
            'status_history',
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
        schema='foodpilot',
    )
    op.create_table(
        'order_confirmations',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('confirmation_id', sa.String(length=64), nullable=False),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('cart_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('cart_fingerprint', sa.String(length=64), nullable=False),
        sa.Column('delivery_address', sa.Text(), nullable=False),
        sa.Column('summary', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column('total_amount', sa.Integer(), nullable=False),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('consumed_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint('total_amount >= 0', name='ck_order_confirmations_total_nonnegative'),
        sa.ForeignKeyConstraint(['cart_id'], ['foodpilot.carts.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['user_id'], ['foodpilot.users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('confirmation_id', name='uq_order_confirmations_confirmation_id'),
        schema='foodpilot',
    )
    op.create_index(
        'ix_foodpilot_order_confirmations_user_id',
        'order_confirmations',
        ['user_id'],
        schema='foodpilot',
    )


def downgrade() -> None:
    op.drop_index('ix_foodpilot_order_confirmations_user_id', 'order_confirmations', schema='foodpilot')
    op.drop_table('order_confirmations', schema='foodpilot')
    op.drop_column('orders', 'status_history', schema='foodpilot')
