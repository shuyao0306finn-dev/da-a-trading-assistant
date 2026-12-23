# 大A鲨鱼助手

面向 A 股新手投资者的网页版学习辅助工具。项目不连接券商账户、不自动下单、不保存券商账号密码、不承诺收益；所有分析都以风险控制、交易纪律和复盘为中心。

## 技术方案

- 前端：React + Vite + TypeScript + Tailwind CSS + ECharts，适配桌面和手机浏览器。
- 后端：Python FastAPI + pandas + numpy + SQLAlchemy。
- 数据源：优先 AKShare；Tushare、同花顺数据接口已在设置和后端结构中预留。
- 数据库：SQLite，适合第一阶段本地 MVP，后续可迁移到 PostgreSQL。
- AI 模块：第一阶段使用规则化分析报告模板，统一输出免责声明，避免“必涨、稳赚、满仓买入”等绝对化表达。

## 项目结构

```text
.
├── backend
│   ├── app
│   │   ├── main.py                 # FastAPI 入口与 REST API
│   │   ├── db.py                   # SQLite 初始化
│   │   ├── models.py               # 数据库表
│   │   ├── schemas.py              # 请求/响应模型
│   │   └── services
│   │       ├── market_data.py      # AKShare 数据适配
│   │       ├── technical.py        # MA/MACD/RSI/BOLL/波动/回撤
│   │       ├── risk.py             # 0-100 风险评分
│   │       └── ai_report.py        # 结构化 AI 风险报告
│   ├── requirements.txt
│   └── pyproject.toml
└── frontend
    ├── src
    │   ├── api/client.ts
    │   ├── components
    │   └── pages
    └── package.json
```

## 数据库表

- `users`：本地用户。
- `watchlist`：自选股、标签、买入价、目标价、止损价、计划仓位。
- `trade_journal`：交易复盘记录、盈亏、情绪、是否遵守计划。
- `trade_plans`：交易计划表单、风控提醒、是否允许生成完整计划。
- `stock_cache`：数据缓存扩展表。
- `risk_reports`：风险评分快照扩展表。
- `user_settings`：数据源、API Key、保守模式、止损规则、最大仓位。

## API 设计

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/search_stock?keyword=` | 股票代码/名称搜索 |
| GET | `/api/stock_quote?code=` | 股票报价、成交量、换手率、PE/PB、市值 |
| GET | `/api/kline?code=&period=` | 分时/日 K/周 K/月 K，含 MA5/10/20/60 |
| GET | `/api/technical_analysis?code=` | 技术面指标和自然语言解释 |
| GET | `/api/fundamental_analysis?code=` | 基本面数据，缺失时明确暂无数据 |
| GET | `/api/news?code=` | 新闻公告入口 |
| POST | `/api/ai_report` | 结构化综合分析报告 |
| GET | `/api/risk_score?code=` | 风险评分 |
| GET/POST/PUT/DELETE | `/api/watchlist` | 自选股和观察池 |
| GET/POST/DELETE | `/api/trade_journal` | 交易复盘 |
| POST | `/api/trade_plan` | 交易纪律表单和计划校验 |
| GET/PUT | `/api/settings` | 数据源和风险偏好设置 |
| GET | `/api/market/summary` | 指数、涨跌家数、热门板块 |

## 第一阶段 MVP 已实现

- 首页 Dashboard：搜索框、大盘指数、自选股、风险提醒、复盘摘要、市场简报。
- 股票搜索：支持代码/名称，数据不可用时显示“暂无数据/数据可能延迟”。
- 股票详情页：报价、K 线、MA 均线、成交量柱、技术分析、AI 综合分析。
- 技术面分析：MA、MACD、RSI、BOLL、5/20/60 日涨跌幅、20 日波动率、最大回撤、量能异常、前高前低。
- AI 风险提示：观察/谨慎/回避/可加入交易计划，含免责声明。
- 自选股：标签、止损参考、风险提醒。
- 交易计划表单：冲动交易识别、仓位过高提醒、无止损价时只生成风险提醒。
- 复盘与设置页：基础可用，支持后续阶段继续扩展。

## 本地运行

后端：

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

前端：

```bash
cd frontend
npm install
npm run dev
```

打开浏览器访问：

```text
http://localhost:5173
```

## 合规边界

- 不连接真实券商账户。
- 不保存券商账号、密码、验证码。
- 不自动下单。
- 不承诺确定性收益。
- 数据源异常时不编造数据。
- 数据缺失时页面显示“暂无数据”。
- 交易计划必须经过风险提示和纪律校验。
