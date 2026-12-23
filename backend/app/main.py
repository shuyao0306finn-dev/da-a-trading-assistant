from __future__ import annotations

import json
from typing import Any

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db import get_db, init_db
from app.models import TradeJournal, TradePlan, UserSettings, WatchlistItem
from app.schemas import (
    AiReportRequest,
    TradeJournalCreate,
    TradePlanCreate,
    UserSettingsIn,
    WatchlistCreate,
    WatchlistUpdate,
)
from app.services.ai_report import DISCLAIMER, build_ai_report
from app.services.market_data import MarketDataProvider
from app.services.risk import calculate_risk_score
from app.services.technical import calculate_technical, enrich_kline_with_ma


app = FastAPI(title="A 股智能投研与交易纪律助手", version="0.1.0")
provider = MarketDataProvider()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    init_db()


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {"status": "ok", "akshare_available": provider.available}


@app.get("/api/search_stock")
def search_stock(keyword: str = Query("", max_length=40), limit: int = 20) -> dict[str, Any]:
    return provider.search_stock(keyword, limit=limit)


@app.get("/api/stock_quote")
def stock_quote(code: str) -> dict[str, Any]:
    return provider.quote(code)


@app.get("/api/kline")
def kline(code: str, period: str = "daily", limit: int = 260) -> dict[str, Any]:
    payload = provider.kline(code, period=period, limit=limit)
    payload["items"] = enrich_kline_with_ma(payload.get("items", []))
    return payload


@app.get("/api/technical_analysis")
def technical_analysis(code: str, period: str = "daily") -> dict[str, Any]:
    payload = provider.kline(code, period=period, limit=260)
    result = calculate_technical(payload.get("items", []))
    result["source"] = payload.get("source", "akshare")
    result["data_message"] = payload.get("message")
    return result


@app.get("/api/fundamental_analysis")
def fundamental_analysis(code: str) -> dict[str, Any]:
    return provider.fundamental(code)


@app.get("/api/news")
def news(code: str) -> dict[str, Any]:
    return provider.news(code)


@app.get("/api/market/summary")
def market_summary() -> dict[str, Any]:
    return provider.market_summary()


@app.post("/api/ai_report")
def ai_report(payload: AiReportRequest) -> dict[str, Any]:
    technical = payload.technical
    fundamental = payload.fundamental
    news_payload = payload.news
    if technical is None:
        technical = technical_analysis(payload.stock_code)
    if fundamental is None:
        fundamental = fundamental_analysis(payload.stock_code)
    if news_payload is None:
        news_payload = news(payload.stock_code)
    return build_ai_report(
        stock_code=payload.stock_code,
        stock_name=payload.stock_name,
        technical=technical,
        fundamental=fundamental,
        news=news_payload,
        holding=payload.holding,
        position_percent=payload.position_percent,
        user_note=payload.user_note,
    )


@app.get("/api/risk_score")
def risk_score(code: str, position_percent: float | None = None) -> dict[str, Any]:
    quote_payload = provider.quote(code)
    tech = technical_analysis(code)
    fundamental = provider.fundamental(code)
    return calculate_risk_score(
        technical=tech,
        quote=quote_payload.get("quote"),
        fundamental=fundamental,
        position_percent=position_percent,
    )


@app.get("/api/watchlist")
def list_watchlist(db: Session = Depends(get_db)) -> dict[str, Any]:
    items = db.query(WatchlistItem).order_by(WatchlistItem.updated_at.desc()).all()
    return {
        "items": [
            {
                "id": item.id,
                "stock_code": item.stock_code,
                "stock_name": item.stock_name,
                "tags": _json_loads(item.tags_json, []),
                "note": item.note,
                "buy_price": item.buy_price,
                "target_price": item.target_price,
                "stop_loss": item.stop_loss,
                "plan_position_percent": item.plan_position_percent,
                "risk_reminders": _watchlist_risks(item),
            }
            for item in items
        ],
    }


@app.post("/api/watchlist")
def create_watchlist(payload: WatchlistCreate, db: Session = Depends(get_db)) -> dict[str, Any]:
    item = WatchlistItem(
        stock_code=payload.stock_code,
        stock_name=payload.stock_name,
        tags_json=json.dumps(payload.tags, ensure_ascii=False),
        note=payload.note,
        buy_price=payload.buy_price,
        target_price=payload.target_price,
        stop_loss=payload.stop_loss,
        plan_position_percent=payload.plan_position_percent,
    )
    db.add(item)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        existing = db.query(WatchlistItem).filter(WatchlistItem.stock_code == payload.stock_code).first()
        if existing is None:
            raise
        return update_watchlist(existing.id, WatchlistUpdate(**payload.model_dump()), db)
    db.refresh(item)
    return {"item": _watchlist_item_to_dict(item)}


@app.put("/api/watchlist/{item_id}")
def update_watchlist(
    item_id: int,
    payload: WatchlistUpdate,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    item = db.query(WatchlistItem).filter(WatchlistItem.id == item_id).first()
    if item is None:
        raise HTTPException(status_code=404, detail="自选股不存在")
    item.stock_code = payload.stock_code
    item.stock_name = payload.stock_name
    item.tags_json = json.dumps(payload.tags, ensure_ascii=False)
    item.note = payload.note
    item.buy_price = payload.buy_price
    item.target_price = payload.target_price
    item.stop_loss = payload.stop_loss
    item.plan_position_percent = payload.plan_position_percent
    db.commit()
    db.refresh(item)
    return {"item": _watchlist_item_to_dict(item)}


@app.delete("/api/watchlist/{item_id}")
def delete_watchlist(item_id: int, db: Session = Depends(get_db)) -> dict[str, Any]:
    item = db.query(WatchlistItem).filter(WatchlistItem.id == item_id).first()
    if item is None:
        raise HTTPException(status_code=404, detail="自选股不存在")
    db.delete(item)
    db.commit()
    return {"ok": True}


@app.post("/api/trade_plan")
def create_trade_plan(payload: TradePlanCreate, db: Session = Depends(get_db)) -> dict[str, Any]:
    warnings = _trade_plan_warnings(payload)
    can_generate = payload.stop_loss_price is not None and not any("不允许生成完整交易计划" in w for w in warnings)
    plan_summary = []
    if can_generate:
        plan_summary = [
            f"交易周期：{payload.cycle}。",
            f"计划仓位：{payload.position_percent or 0:.1f}%，不得临盘加仓。",
            f"止损价：{payload.stop_loss_price}，触发后先执行纪律复核。",
            "若市场环境或个股逻辑发生变化，应重新填写计划，而不是凭感觉调整。",
        ]
    else:
        plan_summary = ["信息不完整或风险过高，本次仅生成风险提醒，不生成完整交易计划。"]

    plan = TradePlan(
        stock_code=payload.stock_code,
        stock_name=payload.stock_name,
        action=payload.action,
        reason=payload.reason,
        cycle=payload.cycle,
        thesis=payload.thesis,
        max_loss_percent=payload.max_loss_percent,
        stop_loss_price=payload.stop_loss_price,
        position_percent=payload.position_percent,
        gap_down_plan=payload.gap_down_plan,
        pause_after_losses=payload.pause_after_losses,
        warnings_json=json.dumps(warnings, ensure_ascii=False),
        can_generate_plan=can_generate,
    )
    db.add(plan)
    db.commit()
    db.refresh(plan)
    return {
        "id": plan.id,
        "can_generate_plan": can_generate,
        "warnings": warnings,
        "plan_summary": plan_summary,
        "disclaimer": DISCLAIMER,
    }


@app.get("/api/trade_journal")
def list_trade_journal(db: Session = Depends(get_db)) -> dict[str, Any]:
    items = db.query(TradeJournal).order_by(TradeJournal.created_at.desc()).all()
    payload = [_journal_to_dict(item) for item in items]
    return {"items": payload, "stats": _journal_stats(payload)}


@app.post("/api/trade_journal")
def create_trade_journal(payload: TradeJournalCreate, db: Session = Depends(get_db)) -> dict[str, Any]:
    pnl = None
    if payload.buy_price and payload.sell_price:
        pnl = round((payload.sell_price / payload.buy_price - 1) * 100, 2)
    item = TradeJournal(**payload.model_dump(), pnl_percent=pnl)
    db.add(item)
    db.commit()
    db.refresh(item)
    return {"item": _journal_to_dict(item)}


@app.delete("/api/trade_journal/{item_id}")
def delete_trade_journal(item_id: int, db: Session = Depends(get_db)) -> dict[str, Any]:
    item = db.query(TradeJournal).filter(TradeJournal.id == item_id).first()
    if item is None:
        raise HTTPException(status_code=404, detail="复盘记录不存在")
    db.delete(item)
    db.commit()
    return {"ok": True}


@app.get("/api/settings")
def get_settings(db: Session = Depends(get_db)) -> dict[str, Any]:
    settings = db.query(UserSettings).filter(UserSettings.user_id == 1).first()
    if settings is None:
        settings = UserSettings(user_id=1)
        db.add(settings)
        db.commit()
        db.refresh(settings)
    return {"settings": _settings_to_dict(settings)}


@app.put("/api/settings")
def update_settings(payload: UserSettingsIn, db: Session = Depends(get_db)) -> dict[str, Any]:
    settings = db.query(UserSettings).filter(UserSettings.user_id == 1).first()
    if settings is None:
        settings = UserSettings(user_id=1)
        db.add(settings)
    settings.data_source = payload.data_source
    settings.tushare_token = payload.tushare_token
    settings.conservative_mode = payload.conservative_mode
    settings.risk_preference = payload.risk_preference
    settings.default_stop_loss_percent = payload.default_stop_loss_percent
    settings.max_position_percent = payload.max_position_percent
    db.commit()
    db.refresh(settings)
    return {"settings": _settings_to_dict(settings)}


def _trade_plan_warnings(payload: TradePlanCreate) -> list[str]:
    warnings: list[str] = []
    weak_reasons = ["感觉会涨", "别人推荐", "朋友推荐", "已经跌很多", "跌很多了", "抄底", "听说"]
    text = f"{payload.reason} {payload.thesis}".lower()
    if any(reason in text for reason in weak_reasons):
        warnings.append("买卖理由包含情绪化或外部推荐特征，存在冲动交易风险。")
    if payload.position_percent is not None and payload.position_percent > 30:
        warnings.append("计划仓位超过 30%，对新手而言仓位偏高，建议降低仓位或继续观察。")
    if payload.stop_loss_price is None:
        warnings.append("未填写止损价，不允许生成完整交易计划，只能生成风险提醒。")
    if payload.max_loss_percent is not None and payload.max_loss_percent > 10:
        warnings.append("最大可接受亏损超过 10%，需要确认是否符合个人风险承受能力。")
    if payload.volatility is not None and payload.volatility > 45:
        warnings.append("该股票近 20 日波动率偏高，建议降低仓位或先观察。")
    if not payload.pause_after_losses:
        warnings.append("连续亏损后未设置暂停机制，容易进入报复性交易。")
    if not warnings:
        warnings.append("未发现明显冲动交易信号，但仍需按计划执行。")
    return warnings


def _watchlist_item_to_dict(item: WatchlistItem) -> dict[str, Any]:
    return {
        "id": item.id,
        "stock_code": item.stock_code,
        "stock_name": item.stock_name,
        "tags": _json_loads(item.tags_json, []),
        "note": item.note,
        "buy_price": item.buy_price,
        "target_price": item.target_price,
        "stop_loss": item.stop_loss,
        "plan_position_percent": item.plan_position_percent,
        "risk_reminders": _watchlist_risks(item),
    }


def _watchlist_risks(item: WatchlistItem) -> list[str]:
    reminders = []
    if item.stop_loss is None:
        reminders.append("尚未设置止损价")
    if item.plan_position_percent and item.plan_position_percent > 30:
        reminders.append("计划仓位超过 30%")
    if not _json_loads(item.tags_json, []):
        reminders.append("尚未添加观察标签")
    return reminders


def _journal_to_dict(item: TradeJournal) -> dict[str, Any]:
    return {
        "id": item.id,
        "stock_code": item.stock_code,
        "stock_name": item.stock_name,
        "buy_date": item.buy_date,
        "buy_price": item.buy_price,
        "sell_date": item.sell_date,
        "sell_price": item.sell_price,
        "buy_reason": item.buy_reason,
        "sell_reason": item.sell_reason,
        "pnl_percent": item.pnl_percent,
        "followed_plan": bool(item.followed_plan),
        "emotion": item.emotion,
        "summary": item.summary,
    }


def _journal_stats(items: list[dict[str, Any]]) -> dict[str, Any]:
    closed = [item for item in items if item.get("pnl_percent") is not None]
    wins = [item for item in closed if item["pnl_percent"] > 0]
    losses = [item for item in closed if item["pnl_percent"] < 0]
    repeated_errors = []
    if any("追高" in (item.get("buy_reason") or "") for item in items):
        repeated_errors.append("买入理由中多次出现追高")
    if any(not item.get("followed_plan") for item in items):
        repeated_errors.append("存在未遵守计划的交易")
    return {
        "total_trades": len(items),
        "win_rate": round(len(wins) / len(closed) * 100, 1) if closed else None,
        "average_profit": round(sum(i["pnl_percent"] for i in wins) / len(wins), 2) if wins else None,
        "average_loss": round(sum(i["pnl_percent"] for i in losses) / len(losses), 2) if losses else None,
        "max_single_loss": min((i["pnl_percent"] for i in losses), default=None),
        "consecutive_losses": _consecutive_losses(closed),
        "repeated_errors": repeated_errors,
    }


def _consecutive_losses(items: list[dict[str, Any]]) -> int:
    current = 0
    best = 0
    for item in reversed(items):
        if item.get("pnl_percent") is not None and item["pnl_percent"] < 0:
            current += 1
            best = max(best, current)
        else:
            current = 0
    return best


def _settings_to_dict(settings: UserSettings) -> dict[str, Any]:
    return {
        "data_source": settings.data_source,
        "tushare_token": settings.tushare_token,
        "conservative_mode": bool(settings.conservative_mode),
        "risk_preference": settings.risk_preference,
        "default_stop_loss_percent": settings.default_stop_loss_percent,
        "max_position_percent": settings.max_position_percent,
    }


def _json_loads(value: str | None, default: Any) -> Any:
    if not value:
        return default
    try:
        return json.loads(value)
    except Exception:
        return default
