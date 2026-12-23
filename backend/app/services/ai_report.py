from __future__ import annotations

from typing import Any

from app.services.risk import calculate_risk_score


DISCLAIMER = "本分析仅供学习和辅助决策，不构成投资建议。市场有风险，决策需由用户自行承担。"
BANNED_WORDS = ["必涨", "稳赚", "无风险", "满仓买入", "必须买入", "保证赚钱"]


def build_ai_report(
    stock_code: str,
    stock_name: str | None,
    technical: dict[str, Any] | None,
    fundamental: dict[str, Any] | None,
    news: dict[str, Any] | None,
    holding: bool = False,
    position_percent: float | None = None,
    user_note: str | None = None,
) -> dict[str, Any]:
    technical = technical or {}
    fundamental = fundamental or {}
    news = news or {}
    risk = calculate_risk_score(technical, quote=None, fundamental=fundamental, position_percent=position_percent)

    signals = technical.get("signals", [])
    indicators = technical.get("indicators", {})
    levels = technical.get("levels", {})
    tech_status = technical.get("data_status")
    fundamental_data = fundamental.get("fundamental")
    news_items = news.get("news", [])

    if tech_status in {"insufficient", "unavailable"}:
        conclusion = "观察"
        risk_notes = ["技术面数据不足，无法形成可靠判断。"]
    elif risk["score"] >= 72 or "可能追高" in signals or "短线趋势偏弱" in signals:
        conclusion = "谨慎" if risk["score"] < 82 else "回避"
        risk_notes = ["当前风险分较高或短线信号不友好，新手应优先控制风险。"]
    elif risk["score"] <= 42 and "MACD 偏弱" not in signals:
        conclusion = "可加入交易计划"
        risk_notes = ["风险分不高，但仍需要等待计划内价格、仓位和止损条件同时满足。"]
    else:
        conclusion = "观察"
        risk_notes = ["信号并不充分，适合先放入观察池，而不是冲动交易。"]

    if not fundamental_data:
        fundamental_reason = "基本面数据不足，无法形成可靠判断；不应仅凭技术走势做重仓决策。"
    else:
        metrics = fundamental_data.get("metrics", {})
        pieces: list[str] = []
        if fundamental_data.get("business"):
            pieces.append(f"主营业务：{fundamental_data['business']}")
        if fundamental_data.get("industry"):
            pieces.append(f"所属行业：{fundamental_data['industry']}")
        if metrics.get("roe") is not None:
            pieces.append(f"ROE 约为 {metrics['roe']}%，可用于观察盈利质量。")
        if metrics.get("net_profit_growth") is not None:
            pieces.append(f"净利润增长约为 {metrics['net_profit_growth']}%，需结合财报口径验证。")
        fundamental_reason = " ".join(pieces) if pieces else "基本面仅获取到部分数据，判断可靠性有限。"

    if news_items:
        market_reason = "近期存在相关新闻，需关注消息是否已经反映在股价和成交量中，避免在情绪高点追入。"
    else:
        market_reason = "新闻公告暂缺或数据源不可用，消息面影响无法充分评估。"

    holding_advice = "若已持仓，可用计划内止损价和前低支撑作为观察条件；若跌破且无法快速收回，应考虑降低风险敞口。"
    not_holding_advice = "若未持仓，更适合先加入观察池，等待趋势、成交量和交易计划同时满足后再评估。"

    sections = {
        "A. 当前结论": conclusion,
        "B. 技术面理由": " ".join(technical.get("explanations", [])) or "技术面数据不足，无法形成可靠判断。",
        "C. 基本面理由": fundamental_reason,
        "D. 市场环境影响": market_reason,
        "E. 主要风险": "；".join(risk_notes + technical.get("signals", [])) or risk["summary"],
        "F. 如果已持仓": holding_advice,
        "G. 如果未持仓": f"{not_holding_advice} 是否值得加入观察池取决于计划价格、止损价、仓位上限和数据完整度。",
        "H. 关键价格位": (
            f"支撑位约 {levels.get('support', '暂无数据')}，压力位约 {levels.get('resistance', '暂无数据')}，"
            f"止损参考位约 {levels.get('stop_loss_reference', '暂无数据')}；这些价格位仅作为辅助参考。"
        ),
        "I. 交易纪律提醒": (
            "生成计划前必须写清买卖理由、交易周期、最大可接受亏损、止损价和仓位比例；"
            "若理由来自感觉、他人推荐或单纯跌多了，应降低优先级。"
        ),
    }

    report = {
        "stock_code": stock_code,
        "stock_name": stock_name,
        "conclusion": conclusion,
        "risk_score": risk,
        "sections": {key: _sanitize(value) for key, value in sections.items()},
        "disclaimer": DISCLAIMER,
        "user_note": user_note,
    }
    return report


def _sanitize(text: str) -> str:
    result = text
    for word in BANNED_WORDS:
        result = result.replace(word, "不应使用绝对化收益表述")
    return result
