from __future__ import annotations

from typing import Any


def calculate_risk_score(
    technical: dict[str, Any] | None,
    quote: dict[str, Any] | None = None,
    fundamental: dict[str, Any] | None = None,
    position_percent: float | None = None,
    behavior_warnings: list[str] | None = None,
) -> dict[str, Any]:
    tech = technical or {}
    indicators = tech.get("indicators", {})
    signals = tech.get("signals", [])
    quote = quote or {}
    fundamental = fundamental or {}
    behavior_warnings = behavior_warnings or []

    trend = 35
    if "短线趋势偏弱" in signals:
        trend += 25
    if "MA5 向下" in signals:
        trend += 15
    if "MACD 偏弱" in signals:
        trend += 10
    if indicators.get("return_20d") is not None and indicators["return_20d"] < -12:
        trend += 10

    volatility = 35
    vol20 = indicators.get("volatility_20d")
    drawdown = indicators.get("max_drawdown_120d")
    if vol20 is not None:
        volatility += max(0, min(35, (vol20 - 25) * 1.1))
    if drawdown is not None and drawdown <= -20:
        volatility += 15

    valuation = 45
    pe = quote.get("pe")
    pb = quote.get("pb")
    if pe is None and pb is None:
        valuation = 55
    else:
        if pe and pe > 60:
            valuation += 25
        elif pe and pe > 35:
            valuation += 12
        if pb and pb > 6:
            valuation += 18
        elif pb and pb > 3:
            valuation += 8

    fundamental_risk = 50
    metrics = (fundamental.get("fundamental") or fundamental).get("metrics", {}) if fundamental else {}
    if metrics:
        if (metrics.get("roe") or 0) >= 12:
            fundamental_risk -= 10
        if metrics.get("net_profit_growth") is not None and metrics["net_profit_growth"] < 0:
            fundamental_risk += 15
        if metrics.get("debt_ratio") is not None and metrics["debt_ratio"] > 70:
            fundamental_risk += 15

    message_risk = 50
    if "成交量异常放大" in signals:
        message_risk += 10
    if "接近前高" in signals:
        message_risk += 8

    position_risk = 30
    if position_percent is not None:
        if position_percent > 50:
            position_risk = 90
        elif position_percent > 30:
            position_risk = 75
        elif position_percent > 15:
            position_risk = 50

    behavior_risk = 25 + min(60, len(behavior_warnings) * 18)

    components = {
        "trend_risk": _clip(trend),
        "volatility_risk": _clip(volatility),
        "valuation_risk": _clip(valuation),
        "fundamental_risk": _clip(fundamental_risk),
        "message_risk": _clip(message_risk),
        "position_risk": _clip(position_risk),
        "behavior_risk": _clip(behavior_risk),
    }
    score = round(
        components["trend_risk"] * 0.22
        + components["volatility_risk"] * 0.18
        + components["valuation_risk"] * 0.14
        + components["fundamental_risk"] * 0.16
        + components["message_risk"] * 0.10
        + components["position_risk"] * 0.10
        + components["behavior_risk"] * 0.10,
        1,
    )
    level = "低"
    if score >= 70:
        level = "高"
    elif score >= 45:
        level = "中"

    return {
        "score": score,
        "level": level,
        "components": components,
        "summary": _summary(score, components),
        "disclaimer": "本分析仅供学习和辅助决策，不构成投资建议。",
    }


def _clip(value: float) -> float:
    return round(max(0, min(100, value)), 1)


def _summary(score: float, components: dict[str, float]) -> str:
    main = max(components, key=components.get)
    names = {
        "trend_risk": "趋势风险",
        "volatility_risk": "波动风险",
        "valuation_risk": "估值风险",
        "fundamental_risk": "基本面风险",
        "message_risk": "消息面风险",
        "position_risk": "仓位风险",
        "behavior_risk": "用户行为风险",
    }
    if score >= 70:
        tone = "综合风险偏高，新手更适合先观察，等待更清晰的交易依据。"
    elif score >= 45:
        tone = "综合风险中等，需要严格控制仓位并预设止损条件。"
    else:
        tone = "综合风险相对较低，但仍不能忽视市场波动和计划执行。"
    return f"{tone} 当前贡献最大的风险项是{names.get(main, main)}。"

