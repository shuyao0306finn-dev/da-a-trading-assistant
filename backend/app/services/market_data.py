from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any, Callable

import pandas as pd

try:
    import akshare as ak
except Exception:  # pragma: no cover - depends on optional runtime dependency
    ak = None


class MarketDataProvider:
    """Thin AKShare adapter with defensive fallbacks.

    The app never fabricates market data. If a source call fails, endpoints return an
    explicit unavailable/delayed status so the UI can show "暂无数据" or "数据可能延迟".
    """

    def __init__(self) -> None:
        self._cache: dict[str, tuple[datetime, Any]] = {}

    @property
    def available(self) -> bool:
        return ak is not None

    def _cached(self, key: str, ttl_seconds: int, loader: Callable[[], Any]) -> Any:
        now = datetime.utcnow()
        cached = self._cache.get(key)
        if cached and (now - cached[0]).total_seconds() < ttl_seconds:
            return cached[1]
        value = loader()
        self._cache[key] = (now, value)
        return value

    def _empty(self, message: str) -> dict[str, Any]:
        return {
            "data_status": "unavailable",
            "source": "akshare",
            "message": message,
        }

    def search_stock(self, keyword: str, limit: int = 20) -> dict[str, Any]:
        if not self.available:
            return {**self._empty("AKShare 未安装，无法搜索 A 股股票。"), "items": []}
        keyword = keyword.strip()
        if not keyword:
            return {"data_status": "ok", "source": "akshare", "items": []}
        try:
            df = self._cached("stock_code_name", 60 * 60 * 6, ak.stock_info_a_code_name)
            code_col = "code" if "code" in df.columns else "代码"
            name_col = "name" if "name" in df.columns else "名称"
            mask = (
                df[code_col].astype(str).str.contains(keyword, case=False, na=False)
                | df[name_col].astype(str).str.contains(keyword, case=False, na=False)
            )
            items = [
                {"code": str(row[code_col]), "name": str(row[name_col]), "industry": None}
                for _, row in df.loc[mask].head(limit).iterrows()
            ]
            return {
                "data_status": "delayed",
                "source": "akshare",
                "message": "股票基础列表来自公开数据源，数据可能延迟。",
                "items": items,
            }
        except Exception:
            return {**self._empty("股票搜索数据暂不可用，可能是数据源连接失败或接口变更。"), "items": []}

    def quote(self, code: str) -> dict[str, Any]:
        if not self.available:
            return {**self._empty("AKShare 未安装，无法获取行情。"), "quote": None}
        try:
            df = self._cached("stock_spot_em", 45, ak.stock_zh_a_spot_em)
            row_df = df[df["代码"].astype(str) == str(code)]
            if row_df.empty:
                return self._historical_quote(code, "实时行情未返回该股票，已尝试使用历史行情。")
            row = row_df.iloc[0]
            quote = {
                "code": str(row.get("代码", code)),
                "name": self._clean(row.get("名称")),
                "price": self._num(row.get("最新价")),
                "change_percent": self._num(row.get("涨跌幅")),
                "change_amount": self._num(row.get("涨跌额")),
                "volume": self._num(row.get("成交量")),
                "amount": self._num(row.get("成交额")),
                "turnover_rate": self._num(row.get("换手率")),
                "pe": self._num(row.get("市盈率-动态")),
                "pb": self._num(row.get("市净率")),
                "market_cap": self._num(row.get("总市值")),
                "float_market_cap": self._num(row.get("流通市值")),
                "high": self._num(row.get("最高")),
                "low": self._num(row.get("最低")),
                "open": self._num(row.get("今开")),
                "previous_close": self._num(row.get("昨收")),
                "industry": None,
            }
            quote["industry"] = self._industry(code)
            return {
                "data_status": "delayed",
                "source": "akshare",
                "message": "行情来自公开数据源，可能存在延迟。",
                "quote": quote,
            }
        except Exception:
            return self._historical_quote(code, "实时行情暂不可用，已尝试使用历史行情。")

    def kline(self, code: str, period: str = "daily", limit: int = 260) -> dict[str, Any]:
        if not self.available:
            return {**self._empty("AKShare 未安装，无法获取 K 线。"), "items": []}
        try:
            if period == "intraday":
                df = ak.stock_zh_a_hist_min_em(symbol=code, period="1", adjust="")
            else:
                end = datetime.now().strftime("%Y%m%d")
                start = (datetime.now() - timedelta(days=365 * 8)).strftime("%Y%m%d")
                ak_period = {"daily": "daily", "weekly": "weekly", "monthly": "monthly"}.get(
                    period,
                    "daily",
                )
                df = ak.stock_zh_a_hist(
                    symbol=code,
                    period=ak_period,
                    start_date=start,
                    end_date=end,
                    adjust="qfq",
                )
            items = self._normalize_kline(df).tail(limit).to_dict(orient="records")
            return {
                "data_status": "delayed",
                "source": "akshare",
                "message": "K 线来自公开数据源，可能存在延迟。",
                "period": period,
                "items": items,
            }
        except Exception:
            return {**self._empty("K 线数据暂不可用，可能是数据源连接失败或接口变更。"), "period": period, "items": []}

    def market_summary(self) -> dict[str, Any]:
        if not self.available:
            return {**self._empty("AKShare 未安装，无法获取市场概览。"), "indexes": [], "breadth": None}
        indexes: list[dict[str, Any]] = []
        breadth: dict[str, Any] | None = None
        hot_boards: list[dict[str, Any]] = []
        messages: list[str] = []

        try:
            df_index = self._cached("index_spot_sina", 60, ak.stock_zh_index_spot_sina)
            wanted = {
                "sh000001": "上证指数",
                "sz399001": "深证成指",
                "sz399006": "创业板指",
                "sh000300": "沪深300",
            }
            code_col = "代码" if "代码" in df_index.columns else "code"
            for code, fallback_name in wanted.items():
                item_df = df_index[df_index[code_col].astype(str) == code]
                if item_df.empty:
                    continue
                row = item_df.iloc[0]
                indexes.append(
                    {
                        "code": code,
                        "name": self._clean(row.get("名称")) or fallback_name,
                        "price": self._num(row.get("最新价") or row.get("close") or row.get("trade")),
                        "change_percent": self._num(row.get("涨跌幅") or row.get("changepercent")),
                        "amount": self._num(row.get("成交额") or row.get("amount")),
                    },
                )
        except Exception:
            messages.append("指数数据暂不可用。")

        try:
            df_spot = self._cached("stock_spot_em", 45, ak.stock_zh_a_spot_em)
            change = pd.to_numeric(df_spot["涨跌幅"], errors="coerce")
            breadth = {
                "up_count": int((change > 0).sum()),
                "down_count": int((change < 0).sum()),
                "flat_count": int((change == 0).sum()),
                "total_amount": self._num(pd.to_numeric(df_spot["成交额"], errors="coerce").sum()),
            }
        except Exception:
            messages.append("市场情绪数据暂不可用。")

        try:
            df_board = self._cached("industry_board_em", 60 * 10, ak.stock_board_industry_name_em)
            hot_boards = [
                {
                    "name": self._clean(row.get("板块名称") or row.get("名称")),
                    "change_percent": self._num(row.get("涨跌幅")),
                }
                for _, row in df_board.head(8).iterrows()
            ]
        except Exception:
            messages.append("热门板块数据暂不可用。")

        status = "delayed" if indexes or breadth or hot_boards else "unavailable"
        return {
            "data_status": status,
            "source": "akshare",
            "message": "；".join(messages) if messages else "市场数据来自公开数据源，可能存在延迟。",
            "indexes": indexes,
            "breadth": breadth,
            "hot_boards": hot_boards,
        }

    def fundamental(self, code: str) -> dict[str, Any]:
        if not self.available:
            return {**self._empty("AKShare 未安装，无法获取基本面数据。"), "fundamental": None}
        profile: dict[str, Any] = {}
        metrics: dict[str, Any] = {}
        messages: list[str] = []

        try:
            info = ak.stock_individual_info_em(symbol=code)
            for _, row in info.iterrows():
                profile[str(row.get("item"))] = self._clean(row.get("value"))
        except Exception:
            messages.append("公司概况暂不可用。")

        try:
            fin = ak.stock_financial_analysis_indicator(symbol=code)
            if not fin.empty:
                latest = fin.iloc[-1]
                metrics = {
                    "report_date": self._clean(latest.get("日期") or latest.get("报告期")),
                    "roe": self._first_num(latest, ["净资产收益率(%)", "加权净资产收益率(%)", "净资产收益率"]),
                    "gross_margin": self._first_num(latest, ["销售毛利率(%)", "毛利率"]),
                    "debt_ratio": self._first_num(latest, ["资产负债率(%)", "资产负债率"]),
                    "net_profit_growth": self._first_num(latest, ["净利润增长率(%)", "净利润同比增长率"]),
                    "revenue_growth": self._first_num(latest, ["主营业务收入增长率(%)", "营业收入同比增长率"]),
                    "operating_cash_flow": self._first_num(latest, ["每股经营性现金流(元)", "经营现金流量净额"]),
                }
        except Exception:
            messages.append("财务指标暂不可用。")

        if not profile and not metrics:
            return {
                **self._empty("暂无可用基本面数据。" if not messages else "；".join(messages)),
                "fundamental": None,
            }

        return {
            "data_status": "delayed",
            "source": "akshare",
            "message": "；".join(messages) if messages else "基本面数据来自公开数据源，可能存在延迟。",
            "fundamental": {
                "business": profile.get("主营业务") or profile.get("经营范围"),
                "industry": profile.get("行业"),
                "profile": profile,
                "metrics": metrics,
                "valuation_compare": None,
                "financial_summary": "已接入公司概况与部分财务指标；行业估值对比将在第二阶段完善。",
            },
        }

    def news(self, code: str) -> dict[str, Any]:
        if not self.available:
            return {**self._empty("AKShare 未安装，无法获取新闻公告。"), "news": [], "announcements": []}
        news_items: list[dict[str, Any]] = []
        messages: list[str] = []
        try:
            df = ak.stock_news_em(symbol=code)
            news_items = [
                {
                    "title": self._clean(row.get("新闻标题") or row.get("title")),
                    "source": self._clean(row.get("文章来源") or row.get("source")),
                    "published_at": self._clean(row.get("发布时间") or row.get("date")),
                    "url": self._clean(row.get("新闻链接") or row.get("url")),
                    "summary": self._clean(row.get("新闻内容") or row.get("summary")),
                }
                for _, row in df.head(10).iterrows()
            ]
        except Exception:
            messages.append("新闻数据暂不可用。")

        return {
            "data_status": "delayed" if news_items else "unavailable",
            "source": "akshare",
            "message": "；".join(messages) if messages else "新闻来自公开数据源，可能存在延迟。",
            "news": news_items,
            "announcements": [],
            "research": [],
        }

    def _industry(self, code: str) -> str | None:
        try:
            info = ak.stock_individual_info_em(symbol=code)
            for _, row in info.iterrows():
                if str(row.get("item")) == "行业":
                    return self._clean(row.get("value"))
        except Exception:
            return None
        return None

    def _historical_quote(self, code: str, message: str) -> dict[str, Any]:
        try:
            kline_payload = self.kline(code, period="daily", limit=2)
            items = kline_payload.get("items", [])
            if not items:
                return {**self._empty("行情数据暂不可用，且暂无可用历史行情。"), "quote": None}
            latest = items[-1]
            previous = items[-2] if len(items) >= 2 else None
            close = self._num(latest.get("close"))
            prev_close = self._num(previous.get("close")) if previous else None
            change_percent = None
            change_amount = None
            if close is not None and prev_close:
                change_amount = close - prev_close
                change_percent = (close / prev_close - 1) * 100
            quote = {
                "code": code,
                "name": self._stock_name(code),
                "price": close,
                "change_percent": self._num(change_percent),
                "change_amount": self._num(change_amount),
                "volume": self._num(latest.get("volume")),
                "amount": self._num(latest.get("amount")),
                "turnover_rate": self._num(latest.get("turnover")),
                "pe": None,
                "pb": None,
                "market_cap": None,
                "float_market_cap": None,
                "high": self._num(latest.get("high")),
                "low": self._num(latest.get("low")),
                "open": self._num(latest.get("open")),
                "previous_close": prev_close,
                "industry": self._industry(code),
            }
            return {
                "data_status": "delayed",
                "source": "akshare",
                "message": f"{message} 数据可能延迟。",
                "quote": quote,
            }
        except Exception:
            return {**self._empty("行情数据暂不可用，且历史行情兜底失败。"), "quote": None}

    def _stock_name(self, code: str) -> str | None:
        try:
            df = self._cached("stock_code_name", 60 * 60 * 6, ak.stock_info_a_code_name)
            code_col = "code" if "code" in df.columns else "代码"
            name_col = "name" if "name" in df.columns else "名称"
            row_df = df[df[code_col].astype(str) == str(code)]
            if row_df.empty:
                return None
            return self._clean(row_df.iloc[0].get(name_col))
        except Exception:
            return None

    def _normalize_kline(self, df: pd.DataFrame) -> pd.DataFrame:
        if df is None or df.empty:
            return pd.DataFrame(
                columns=["date", "open", "close", "high", "low", "volume", "amount", "turnover"],
            )
        mapping = {
            "日期": "date",
            "时间": "date",
            "开盘": "open",
            "收盘": "close",
            "最高": "high",
            "最低": "low",
            "成交量": "volume",
            "成交额": "amount",
            "换手率": "turnover",
        }
        normalized = df.rename(columns=mapping)
        keep = ["date", "open", "close", "high", "low", "volume", "amount", "turnover"]
        for col in keep:
            if col not in normalized.columns:
                normalized[col] = None
        for col in ["open", "close", "high", "low", "volume", "amount", "turnover"]:
            normalized[col] = pd.to_numeric(normalized[col], errors="coerce")
        normalized["date"] = normalized["date"].astype(str)
        return normalized[keep].dropna(subset=["open", "close", "high", "low"])

    def _first_num(self, row: pd.Series, names: list[str]) -> float | None:
        for name in names:
            if name in row:
                value = self._num(row.get(name))
                if value is not None:
                    return value
        return None

    def _num(self, value: Any) -> float | None:
        try:
            if value is None or pd.isna(value):
                return None
            number = float(value)
            if pd.isna(number):
                return None
            return number
        except Exception:
            return None

    def _clean(self, value: Any) -> str | None:
        if value is None:
            return None
        text = str(value).strip()
        if not text or text.lower() == "nan":
            return None
        return text
