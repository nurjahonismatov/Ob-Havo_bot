"""Initial MeteoUZ schema

Revision ID: 0001_initial
Revises:
Create Date: 2026-12-23 00:00:00
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0001_initial"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "regions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("code", sa.String(length=8), nullable=False, unique=True),
        sa.Column("name_uz", sa.String(length=120), nullable=False),
        sa.Column("name_ru", sa.String(length=120), nullable=False),
        sa.Column("name_en", sa.String(length=120), nullable=False),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=False),
    )
    op.create_table(
        "districts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("region_id", sa.Integer(), sa.ForeignKey("regions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name_uz", sa.String(length=150), nullable=False),
        sa.Column("name_ru", sa.String(length=150), nullable=False),
        sa.Column("name_en", sa.String(length=150), nullable=False),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=False),
    )
    op.create_index("ix_districts_region_id", "districts", ["region_id"])
    op.create_index("ix_districts_name_uz", "districts", ["name_uz"])

    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("telegram_id", sa.BigInteger(), nullable=False, unique=True),
        sa.Column("username", sa.String(length=64), nullable=True),
        sa.Column("full_name", sa.String(length=160), nullable=False),
        sa.Column("language", sa.String(length=5), nullable=False, server_default="uz"),
        sa.Column("region_id", sa.Integer(), sa.ForeignKey("regions.id", ondelete="SET NULL"), nullable=True),
        sa.Column("district_id", sa.Integer(), sa.ForeignKey("districts.id", ondelete="SET NULL"), nullable=True),
        sa.Column("latitude", sa.Float(), nullable=True),
        sa.Column("longitude", sa.Float(), nullable=True),
        sa.Column("timezone", sa.String(length=64), nullable=False, server_default="Asia/Tashkent"),
        sa.Column("is_blocked", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_active_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_users_telegram_id", "users", ["telegram_id"])

    op.create_table(
        "notification_settings",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True),
        sa.Column("morning_enabled", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("evening_enabled", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("rain_alert", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("snow_alert", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("wind_alert", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("temperature_alert", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("morning_time", sa.String(length=5), nullable=False, server_default="07:00"),
        sa.Column("evening_time", sa.String(length=5), nullable=False, server_default="20:00"),
        sa.Column("mode", sa.String(length=24), nullable=False, server_default="all"),
        sa.Column("timezone", sa.String(length=64), nullable=False, server_default="Asia/Tashkent"),
    )

    op.create_table(
        "favorite_locations",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=False),
        sa.UniqueConstraint("user_id", "latitude", "longitude", name="uq_user_fav_coords"),
    )
    op.create_index("ix_favorite_locations_user_id", "favorite_locations", ["user_id"])

    op.create_table(
        "notification_logs",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("notification_type", sa.String(length=48), nullable=False),
        sa.Column("dedup_key", sa.String(length=120), nullable=True),
        sa.Column("sent_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False),
    )
    op.create_index("ix_notification_logs_user_id", "notification_logs", ["user_id"])
    op.create_index("ix_notification_logs_dedup_key", "notification_logs", ["dedup_key"])

    op.create_table(
        "error_logs",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("scope", sa.String(length=64), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("occurred_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("error_logs")
    op.drop_table("notification_logs")
    op.drop_table("favorite_locations")
    op.drop_table("notification_settings")
    op.drop_table("users")
    op.drop_table("districts")
    op.drop_table("regions")
