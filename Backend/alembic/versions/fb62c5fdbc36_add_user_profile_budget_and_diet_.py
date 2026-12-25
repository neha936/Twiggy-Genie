"""add user profile budget and diet constraints

Revision ID: fb62c5fdbc36
Revises: 15917ee37bf2
Create Date: 2026-12-25 17:36:06.803567

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'fb62c5fdbc36'
down_revision: Union[str, None] = '15917ee37bf2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('user_profiles', sa.Column('budget', sa.Integer(), nullable=True), schema='foodpilot')
    op.create_check_constraint(
        'ck_user_profiles_diet',
        'user_profiles',
        "diet IS NULL OR diet IN ('veg', 'jain', 'eggetarian', 'nonveg')",
        schema='foodpilot',
    )
    op.create_check_constraint(
        'ck_user_profiles_budget_positive',
        'user_profiles',
        'budget IS NULL OR budget > 0',
        schema='foodpilot',
    )


def downgrade() -> None:
    op.drop_constraint('ck_user_profiles_budget_positive', 'user_profiles', schema='foodpilot', type_='check')
    op.drop_constraint('ck_user_profiles_diet', 'user_profiles', schema='foodpilot', type_='check')
    op.drop_column('user_profiles', 'budget', schema='foodpilot')
