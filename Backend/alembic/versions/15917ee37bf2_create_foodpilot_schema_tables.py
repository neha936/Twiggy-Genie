"""create foodpilot schema tables

Revision ID: 15917ee37bf2
Revises:
Create Date: 2026-12-24 18:45:02.547177

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = '15917ee37bf2'
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("CREATE SCHEMA IF NOT EXISTS foodpilot")

    op.create_table('restaurants',
    sa.Column('id', sa.String(length=16), nullable=False),
    sa.Column('name', sa.String(length=160), nullable=False),
    sa.Column('city', sa.String(length=80), nullable=False),
    sa.Column('cuisine', sa.String(length=80), nullable=False),
    sa.Column('description', sa.Text(), nullable=True),
    sa.Column('lat', sa.Float(), nullable=False),
    sa.Column('lng', sa.Float(), nullable=False),
    sa.Column('rating', sa.Float(), nullable=False),
    sa.Column('open_hours', sa.String(length=120), nullable=False),
    sa.Column('is_open', sa.Boolean(), server_default=sa.text('true'), nullable=False),
    sa.Column('price_band', sa.Integer(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.CheckConstraint('price_band BETWEEN 1 AND 4', name='ck_restaurants_price_band'),
    sa.CheckConstraint('rating BETWEEN 0 AND 5', name='ck_restaurants_rating'),
    sa.PrimaryKeyConstraint('id'),
    schema='foodpilot'
    )
    op.create_index(op.f('ix_foodpilot_restaurants_city'), 'restaurants', ['city'], unique=False, schema='foodpilot')
    op.create_index(op.f('ix_foodpilot_restaurants_cuisine'), 'restaurants', ['cuisine'], unique=False, schema='foodpilot')
    op.create_index(op.f('ix_foodpilot_restaurants_is_open'), 'restaurants', ['is_open'], unique=False, schema='foodpilot')
    op.create_index(op.f('ix_foodpilot_restaurants_price_band'), 'restaurants', ['price_band'], unique=False, schema='foodpilot')
    op.create_index(op.f('ix_foodpilot_restaurants_rating'), 'restaurants', ['rating'], unique=False, schema='foodpilot')

    op.create_table('users',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('email', sa.String(length=320), nullable=False),
    sa.Column('hashed_password', sa.String(length=255), nullable=False),
    sa.Column('is_active', sa.Boolean(), server_default=sa.text('true'), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('email'),
    schema='foodpilot'
    )

    op.create_table('carts',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('user_id', sa.UUID(), nullable=False),
    sa.Column('status', sa.String(length=20), server_default=sa.text("'active'"), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.CheckConstraint("status IN ('active', 'converted', 'abandoned')", name='ck_carts_status'),
    sa.ForeignKeyConstraint(['user_id'], ['foodpilot.users.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id'),
    schema='foodpilot'
    )
    op.create_index(op.f('ix_foodpilot_carts_user_id'), 'carts', ['user_id'], unique=False, schema='foodpilot')
    op.create_index('uq_carts_active_user', 'carts', ['user_id'], unique=True, schema='foodpilot', postgresql_where=sa.text("status = 'active'"))

    op.create_table('dishes',
    sa.Column('id', sa.String(length=16), nullable=False),
    sa.Column('restaurant_id', sa.String(length=16), nullable=False),
    sa.Column('name', sa.String(length=200), nullable=False),
    sa.Column('veg_type', sa.String(length=20), nullable=False),
    sa.Column('jain_friendly', sa.Boolean(), server_default=sa.text('false'), nullable=False),
    sa.Column('spice_level', sa.SmallInteger(), nullable=False),
    sa.Column('allergens', postgresql.JSONB(astext_type=sa.Text()), server_default=sa.text("'[]'::jsonb"), nullable=False),
    sa.Column('price', sa.Integer(), nullable=False),
    sa.Column('prep_minutes', sa.SmallInteger(), nullable=False),
    sa.Column('rating', sa.Float(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.CheckConstraint("veg_type IN ('veg', 'egg', 'nonveg')", name='ck_dishes_veg_type'),
    sa.CheckConstraint('prep_minutes > 0', name='ck_dishes_prep_minutes_positive'),
    sa.CheckConstraint('price > 0', name='ck_dishes_price_positive'),
    sa.CheckConstraint('rating BETWEEN 0 AND 5', name='ck_dishes_rating'),
    sa.CheckConstraint('spice_level BETWEEN 0 AND 5', name='ck_dishes_spice_level'),
    sa.ForeignKeyConstraint(['restaurant_id'], ['foodpilot.restaurants.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id'),
    schema='foodpilot'
    )
    op.create_index('ix_dishes_allergens_gin', 'dishes', ['allergens'], unique=False, schema='foodpilot', postgresql_using='gin')
    op.create_index(op.f('ix_foodpilot_dishes_jain_friendly'), 'dishes', ['jain_friendly'], unique=False, schema='foodpilot')
    op.create_index(op.f('ix_foodpilot_dishes_price'), 'dishes', ['price'], unique=False, schema='foodpilot')
    op.create_index(op.f('ix_foodpilot_dishes_rating'), 'dishes', ['rating'], unique=False, schema='foodpilot')
    op.create_index(op.f('ix_foodpilot_dishes_restaurant_id'), 'dishes', ['restaurant_id'], unique=False, schema='foodpilot')
    op.create_index(op.f('ix_foodpilot_dishes_veg_type'), 'dishes', ['veg_type'], unique=False, schema='foodpilot')

    op.create_table('user_profiles',
    sa.Column('user_id', sa.UUID(), nullable=False),
    sa.Column('full_name', sa.String(length=120), nullable=True),
    sa.Column('phone', sa.String(length=32), nullable=True),
    sa.Column('city', sa.String(length=80), nullable=True),
    sa.Column('address', sa.Text(), nullable=True),
    sa.Column('diet', sa.String(length=20), nullable=True),
    sa.Column('allergens', postgresql.JSONB(astext_type=sa.Text()), server_default=sa.text("'[]'::jsonb"), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['foodpilot.users.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('user_id'),
    schema='foodpilot'
    )
    op.create_index(op.f('ix_foodpilot_user_profiles_city'), 'user_profiles', ['city'], unique=False, schema='foodpilot')

    op.create_table('cart_items',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('cart_id', sa.UUID(), nullable=False),
    sa.Column('dish_id', sa.String(length=16), nullable=False),
    sa.Column('quantity', sa.Integer(), nullable=False),
    sa.Column('unit_price', sa.Integer(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.CheckConstraint('quantity > 0', name='ck_cart_items_quantity_positive'),
    sa.CheckConstraint('unit_price >= 0', name='ck_cart_items_unit_price_nonnegative'),
    sa.ForeignKeyConstraint(['cart_id'], ['foodpilot.carts.id'], ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['dish_id'], ['foodpilot.dishes.id'], ondelete='RESTRICT'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('cart_id', 'dish_id', name='uq_cart_items_cart_dish'),
    schema='foodpilot'
    )
    op.create_index(op.f('ix_foodpilot_cart_items_cart_id'), 'cart_items', ['cart_id'], unique=False, schema='foodpilot')
    op.create_index(op.f('ix_foodpilot_cart_items_dish_id'), 'cart_items', ['dish_id'], unique=False, schema='foodpilot')

    op.create_table('orders',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('user_id', sa.UUID(), nullable=False),
    sa.Column('cart_id', sa.UUID(), nullable=True),
    sa.Column('status', sa.String(length=20), server_default=sa.text("'pending'"), nullable=False),
    sa.Column('delivery_address', sa.Text(), nullable=False),
    sa.Column('total_amount', sa.Integer(), server_default=sa.text('0'), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.CheckConstraint("status IN ('pending', 'confirmed', 'preparing', 'out_for_delivery', 'delivered', 'cancelled')", name='ck_orders_status'),
    sa.CheckConstraint('total_amount >= 0', name='ck_orders_total_amount_nonnegative'),
    sa.ForeignKeyConstraint(['cart_id'], ['foodpilot.carts.id'], ondelete='SET NULL'),
    sa.ForeignKeyConstraint(['user_id'], ['foodpilot.users.id'], ondelete='RESTRICT'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('cart_id'),
    schema='foodpilot'
    )
    op.create_index(op.f('ix_foodpilot_orders_user_id'), 'orders', ['user_id'], unique=False, schema='foodpilot')

    op.create_table('order_items',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('order_id', sa.UUID(), nullable=False),
    sa.Column('dish_id', sa.String(length=16), nullable=False),
    sa.Column('quantity', sa.Integer(), nullable=False),
    sa.Column('unit_price', sa.Integer(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.CheckConstraint('quantity > 0', name='ck_order_items_quantity_positive'),
    sa.CheckConstraint('unit_price >= 0', name='ck_order_items_unit_price_nonnegative'),
    sa.ForeignKeyConstraint(['dish_id'], ['foodpilot.dishes.id'], ondelete='RESTRICT'),
    sa.ForeignKeyConstraint(['order_id'], ['foodpilot.orders.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('order_id', 'dish_id', name='uq_order_items_order_dish'),
    schema='foodpilot'
    )
    op.create_index(op.f('ix_foodpilot_order_items_dish_id'), 'order_items', ['dish_id'], unique=False, schema='foodpilot')
    op.create_index(op.f('ix_foodpilot_order_items_order_id'), 'order_items', ['order_id'], unique=False, schema='foodpilot')


def downgrade() -> None:
    op.drop_table('order_items', schema='foodpilot')
    op.drop_table('orders', schema='foodpilot')
    op.drop_table('cart_items', schema='foodpilot')
    op.drop_table('user_profiles', schema='foodpilot')
    op.drop_table('dishes', schema='foodpilot')
    op.drop_table('carts', schema='foodpilot')
    op.drop_table('restaurants', schema='foodpilot')
    op.drop_table('users', schema='foodpilot')
