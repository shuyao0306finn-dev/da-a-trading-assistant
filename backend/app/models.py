from __future__ import annotations

from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
    )


class User(Base, TimestampMixin):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    username: Mapped[str] = mapped_column(String(80), nullable=False, unique=True)

    watchlist_items: Mapped[list["WatchlistItem"]] = relationship(back_populates="user")


class WatchlistItem(Base, TimestampMixin):
    __tablename__ = "watchlist"
    __table_args__ = (UniqueConstraint("user_id", "stock_code", name="uq_watchlist_user_stock"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), default=1, index=True)
    stock_code: Mapped[str] = mapped_column(String(16), index=True)
    stock_name: Mapped[str | None] = mapped_column(String(80), nullable=True)
    tags_json: Mapped[str] = mapped_column(Text, default="[]")
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    buy_price: Mapped[float | None] = mapped_column(Float, nullable=True)
    target_price: Mapped[float | None] = mapped_column(Float, nullable=True)
    stop_loss: Mapped[float | None] = mapped_column(Float, nullable=True)
    plan_position_percent: Mapped[float | None] = mapped_column(Float, nullable=True)

    user: Mapped[User] = relationship(back_populates="watchlist_items")


class TradePlan(Base, TimestampMixin):
    __tablename__ = "trade_plans"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), default=1, index=True)
    stock_code: Mapped[str] = mapped_column(String(16), index=True)
    stock_name: Mapped[str | None] = mapped_column(String(80), nullable=True)
    action: Mapped[str] = mapped_column(String(16), default="buy")
    reason: Mapped[str] = mapped_column(Text)
    cycle: Mapped[str] = mapped_column(String(20))
    thesis: Mapped[str] = mapped_column(Text)
    max_loss_percent: Mapped[float | None] = mapped_column(Float, nullable=True)
    stop_loss_price: Mapped[float | None] = mapped_column(Float, nullable=True)
    position_percent: Mapped[float | None] = mapped_column(Float, nullable=True)
    gap_down_plan: Mapped[str] = mapped_column(Text)
    pause_after_losses: Mapped[bool] = mapped_column(Integer, default=0)
    warnings_json: Mapped[str] = mapped_column(Text, default="[]")
    can_generate_plan: Mapped[bool] = mapped_column(Integer, default=0)


class TradeJournal(Base, TimestampMixin):
    __tablename__ = "trade_journal"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), default=1, index=True)
    stock_code: Mapped[str] = mapped_column(String(16), index=True)
    stock_name: Mapped[str | None] = mapped_column(String(80), nullable=True)
    buy_date: Mapped[str | None] = mapped_column(String(20), nullable=True)
    buy_price: Mapped[float | None] = mapped_column(Float, nullable=True)
    sell_date: Mapped[str | None] = mapped_column(String(20), nullable=True)
    sell_price: Mapped[float | None] = mapped_column(Float, nullable=True)
    buy_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    sell_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    pnl_percent: Mapped[float | None] = mapped_column(Float, nullable=True)
    followed_plan: Mapped[bool] = mapped_column(Integer, default=0)
    emotion: Mapped[str | None] = mapped_column(String(40), nullable=True)
    summary: Mapped[str | None] = mapped_column(Text, nullable=True)


class StockCache(Base, TimestampMixin):
    __tablename__ = "stock_cache"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    cache_key: Mapped[str] = mapped_column(String(120), unique=True, index=True)
    payload_json: Mapped[str] = mapped_column(Text)
    source: Mapped[str] = mapped_column(String(40), default="akshare")


class RiskReport(Base, TimestampMixin):
    __tablename__ = "risk_reports"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), default=1, index=True)
    stock_code: Mapped[str] = mapped_column(String(16), index=True)
    score: Mapped[float] = mapped_column(Float)
    components_json: Mapped[str] = mapped_column(Text)
    summary: Mapped[str] = mapped_column(Text)


class UserSettings(Base, TimestampMixin):
    __tablename__ = "user_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), default=1, unique=True)
    data_source: Mapped[str] = mapped_column(String(40), default="akshare")
    tushare_token: Mapped[str | None] = mapped_column(Text, nullable=True)
    conservative_mode: Mapped[bool] = mapped_column(Integer, default=1)
    risk_preference: Mapped[str] = mapped_column(String(20), default="保守")
    default_stop_loss_percent: Mapped[float] = mapped_column(Float, default=8.0)
    max_position_percent: Mapped[float] = mapped_column(Float, default=30.0)

