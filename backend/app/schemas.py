from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class ApiMeta(BaseModel):
    data_status: str = "ok"
    source: str = "akshare"
    message: str | None = None


class StockSearchItem(BaseModel):
    code: str
    name: str
    industry: str | None = None


class WatchlistCreate(BaseModel):
    stock_code: str
    stock_name: str | None = None
    tags: list[str] = Field(default_factory=list)
    note: str | None = None
    buy_price: float | None = None
    target_price: float | None = None
    stop_loss: float | None = None
    plan_position_percent: float | None = None


class WatchlistUpdate(WatchlistCreate):
    pass


class WatchlistOut(WatchlistCreate):
    id: int
    risk_reminders: list[str] = Field(default_factory=list)


class TradePlanCreate(BaseModel):
    stock_code: str
    stock_name: str | None = None
    action: str = "buy"
    reason: str
    cycle: str
    thesis: str
    max_loss_percent: float | None = None
    stop_loss_price: float | None = None
    position_percent: float | None = None
    gap_down_plan: str
    pause_after_losses: bool = False
    volatility: float | None = None


class TradePlanOut(BaseModel):
    id: int | None = None
    can_generate_plan: bool
    warnings: list[str]
    plan_summary: list[str]
    disclaimer: str


class TradeJournalCreate(BaseModel):
    stock_code: str
    stock_name: str | None = None
    buy_date: str | None = None
    buy_price: float | None = None
    sell_date: str | None = None
    sell_price: float | None = None
    buy_reason: str | None = None
    sell_reason: str | None = None
    followed_plan: bool = False
    emotion: str | None = None
    summary: str | None = None


class TradeJournalOut(TradeJournalCreate):
    id: int
    pnl_percent: float | None = None


class AiReportRequest(BaseModel):
    stock_code: str
    stock_name: str | None = None
    holding: bool = False
    position_percent: float | None = None
    user_note: str | None = None
    technical: dict[str, Any] | None = None
    fundamental: dict[str, Any] | None = None
    news: dict[str, Any] | None = None


class UserSettingsIn(BaseModel):
    data_source: str = "akshare"
    tushare_token: str | None = None
    conservative_mode: bool = True
    risk_preference: str = "保守"
    default_stop_loss_percent: float = 8.0
    max_position_percent: float = 30.0

