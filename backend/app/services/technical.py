from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd


def calculate_technical(kline_items: list[dict[str, Any]]) -> dict[str, Any]:
    if len(kline_items) < 30:
        return {
            "data_status": "insufficient",
            "message": "K 线数据不足，无法形成可靠技术面判断。",
            "indicators": {},
            "signals": [],
            "explanations": ["数据不足，无法形成可靠判断。"],
            "levels": {},
        }

    df = pd.DataFrame(kline_items).copy()
    for col in ["open", "close", "high", "low", "volume", "turnover"]:
        df[col] = pd.to_numeric(df[col], errors="coerce")
    df = df.dropna(subset=["close", "high", "low", "volume"])
    if len(df) < 30:
        return {
            "data_status": "insufficient",
            "message": "有效 K 线数据不足，无法形成可靠技术面判断。",
            "indicators": {},
            "signals": [],
            "explanations": ["数据不足，无法形成可靠判断。"],
            "levels": {},
        }

    close = df["close"]
    high = df["high"]
    low = df["low"]
    volume = df["volume"]

    for window in [5, 10, 20, 60]:
        df[f"ma{window}"] = close.rolling(window).mean()

    ema12 = close.ewm(span=12, adjust=False).mean()
    ema26 = close.ewm(span=26, adjust=False).mean()
    dif = ema12 - ema26
    dea = dif.ewm(span=9, adjust=False).mean()
    macd_bar = (dif - dea) * 2

    delta = close.diff()
    gain = delta.clip(lower=0).rolling(14).mean()
    loss = (-delta.clip(upper=0)).rolling(14).mean()
    rsi = 100 - (100 / (1 + gain / loss.replace(0, np.nan)))

    boll_mid = close.rolling(20).mean()
    boll_std = close.rolling(20).std()
    boll_upper = boll_mid + 2 * boll_std
    boll_lower = boll_mid - 2 * boll_std

    latest = df.iloc[-1]
    prev = df.iloc[-2]
    last_close = float(latest["close"])
    pct_5 = _pct_change(close, 5)
    pct_20 = _pct_change(close, 20)
    pct_60 = _pct_change(close, 60)
    vol_20 = float(close.pct_change().tail(20).std(skipna=True) * np.sqrt(244) * 100)
    max_dd = _max_drawdown(close.tail(120))
    vol_ma20 = volume.rolling(20).mean().iloc[-1]
    volume_ratio = float(volume.iloc[-1] / vol_ma20) if vol_ma20 and not np.isnan(vol_ma20) else None
    recent_high = float(high.tail(60).max())
    recent_low = float(low.tail(60).min())
    near_high = (recent_high - last_close) / recent_high <= 0.03 if recent_high else False
    near_low = (last_close - recent_low) / recent_low <= 0.03 if recent_low else False

    ma_values = {
        "ma5": _round(latest.get("ma5")),
        "ma10": _round(latest.get("ma10")),
        "ma20": _round(latest.get("ma20")),
        "ma60": _round(latest.get("ma60")),
    }
    signals: list[str] = []
    explanations: list[str] = []

    ma5 = latest.get("ma5")
    ma20 = latest.get("ma20")
    prev_ma5 = prev.get("ma5")
    if _valid(ma20) and last_close < ma20:
        signals.append("短线趋势偏弱")
        explanations.append(
            "当前股价低于 MA20，说明价格尚未重新站上中短期成本区。若已持仓，应重点关注前低支撑；若未持仓，不宜在趋势不明朗时冲动介入。",
        )
    elif _valid(ma20) and last_close > ma20:
        explanations.append("当前股价位于 MA20 上方，中短期趋势相对更积极，但仍需要观察成交量和大盘环境是否配合。")

    if _valid(ma5) and _valid(prev_ma5) and ma5 < prev_ma5:
        signals.append("MA5 向下")
        explanations.append("MA5 正在下行，短线资金承接力度偏弱，新手更适合等待价格重新企稳。")

    if macd_bar.iloc[-1] < 0 and dif.iloc[-1] < dea.iloc[-1]:
        signals.append("MACD 偏弱")
        explanations.append("MACD 位于弱势区间，说明短线动能尚未明显修复。")
    elif macd_bar.iloc[-1] > 0 and dif.iloc[-1] > dea.iloc[-1]:
        explanations.append("MACD 动能为正，但需要避免仅凭单一指标做交易决定。")

    latest_rsi = float(rsi.iloc[-1]) if not np.isnan(rsi.iloc[-1]) else None
    if latest_rsi is not None and latest_rsi >= 70:
        signals.append("可能追高")
        explanations.append("RSI 高于 70，短线过热概率上升，追涨风险较高。")
    elif latest_rsi is not None and latest_rsi <= 30:
        signals.append("超跌观察")
        explanations.append("RSI 低于 30，存在超跌特征，但超跌不等于立即反转，需要等待止跌证据。")

    if near_high:
        signals.append("接近前高")
        explanations.append("价格接近近 60 日前高，若量能无法继续放大，可能面临压力位回落风险。")
    if near_low:
        signals.append("接近前低")
        explanations.append("价格接近近 60 日前低，需观察该位置是否有效支撑，破位时风险会明显上升。")
    if volume_ratio and volume_ratio >= 1.8:
        signals.append("成交量异常放大")
        explanations.append("最新成交量明显高于 20 日均量，说明分歧或资金关注度提升，需要结合价格方向判断。")
    if max_dd <= -20:
        signals.append("回撤较大")
        explanations.append("近阶段最大回撤较大，说明波动和持仓心理压力都偏高，新手应降低仓位或先观察。")

    support = recent_low
    resistance = recent_high
    stop_loss_reference = round(max(support * 0.97, last_close * 0.9), 2)

    return {
        "data_status": "ok",
        "message": "技术指标基于公开 K 线计算，数据可能延迟。",
        "indicators": {
            **ma_values,
            "macd": {
                "dif": _round(dif.iloc[-1]),
                "dea": _round(dea.iloc[-1]),
                "bar": _round(macd_bar.iloc[-1]),
            },
            "rsi14": _round(latest_rsi),
            "boll": {
                "upper": _round(boll_upper.iloc[-1]),
                "mid": _round(boll_mid.iloc[-1]),
                "lower": _round(boll_lower.iloc[-1]),
            },
            "return_5d": _round(pct_5),
            "return_20d": _round(pct_20),
            "return_60d": _round(pct_60),
            "volatility_20d": _round(vol_20),
            "max_drawdown_120d": _round(max_dd),
            "volume_ratio_vs_20d": _round(volume_ratio),
        },
        "signals": list(dict.fromkeys(signals)),
        "explanations": explanations or ["技术指标没有出现特别突出的单边信号，仍应结合基本面、市场环境和交易计划判断。"],
        "levels": {
            "support": round(support, 2),
            "resistance": round(resistance, 2),
            "stop_loss_reference": stop_loss_reference,
        },
    }


def enrich_kline_with_ma(kline_items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    if not kline_items:
        return []
    df = pd.DataFrame(kline_items).copy()
    df["close"] = pd.to_numeric(df["close"], errors="coerce")
    for window in [5, 10, 20, 60]:
        df[f"ma{window}"] = df["close"].rolling(window).mean().round(3)
    return df.replace({np.nan: None}).to_dict(orient="records")


def _pct_change(close: pd.Series, days: int) -> float | None:
    if len(close) <= days:
        return None
    base = close.iloc[-days - 1]
    if not base:
        return None
    return float((close.iloc[-1] / base - 1) * 100)


def _max_drawdown(close: pd.Series) -> float:
    peak = close.cummax()
    drawdown = close / peak - 1
    return float(drawdown.min() * 100)


def _round(value: Any, digits: int = 2) -> float | None:
    if value is None:
        return None
    try:
        number = float(value)
        if np.isnan(number):
            return None
        return round(number, digits)
    except Exception:
        return None


def _valid(value: Any) -> bool:
    try:
        return value is not None and not np.isnan(float(value))
    except Exception:
        return False

