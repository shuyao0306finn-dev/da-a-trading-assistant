import { BookmarkPlus, Loader2, RefreshCw, ShieldAlert } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";

import { api } from "../api/client";
import EmptyState from "../components/EmptyState";
import KLineChart from "../components/KLineChart";
import MetricCard from "../components/MetricCard";
import RiskScorePanel from "../components/RiskScorePanel";
import StockSearch from "../components/StockSearch";
import type { AiReport, KlineItem, Quote, RiskScore, TechnicalAnalysis } from "../types";
import { formatMoney, formatNumber, formatPercent, toneByChange } from "../utils/format";

const periods = [
  { key: "intraday", label: "分时" },
  { key: "daily", label: "日 K" },
  { key: "weekly", label: "周 K" },
  { key: "monthly", label: "月 K" },
];

const tagOptions = ["观察中", "已持仓", "高风险", "基本面关注", "短线题材"];

export default function StockDetail() {
  const { code = "" } = useParams();
  const [period, setPeriod] = useState("daily");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [kline, setKline] = useState<KlineItem[]>([]);
  const [technical, setTechnical] = useState<TechnicalAnalysis | null>(null);
  const [fundamental, setFundamental] = useState<any>(null);
  const [news, setNews] = useState<any>(null);
  const [report, setReport] = useState<AiReport | null>(null);
  const [risk, setRisk] = useState<RiskScore | null>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>(["观察中"]);
  const [watchMessage, setWatchMessage] = useState("");
  const [planResult, setPlanResult] = useState<any>(null);

  useEffect(() => {
    if (!code) return;
    let active = true;
    async function load() {
      setLoading(true);
      setStatus("");
      try {
        const [quoteRes, klineRes, techRes, fundRes, newsRes, riskRes] = await Promise.all([
          api.quote(code),
          api.kline(code, period),
          api.technical(code, period === "intraday" ? "daily" : period),
          api.fundamental(code),
          api.news(code),
          api.riskScore(code),
        ]);
        if (!active) return;
        setQuote(quoteRes.quote);
        setKline(klineRes.items);
        setTechnical(techRes);
        setFundamental(fundRes);
        setNews(newsRes);
        setRisk(riskRes);
        setStatus([quoteRes.message, klineRes.message].filter(Boolean).join("；"));
        const ai = await api.aiReport({
          stock_code: code,
          stock_name: quoteRes.quote?.name,
          technical: techRes,
          fundamental: fundRes,
          news: newsRes,
          holding: false,
        });
        if (active) setReport(ai);
      } catch (error) {
        if (!active) return;
        setStatus(error instanceof Error ? error.message : "加载失败");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [code, period]);

  const indicators = technical?.indicators || {};
  const name = quote?.name || code;

  async function addWatchlist() {
    setWatchMessage("");
    try {
      await api.addWatchlist({
        stock_code: code,
        stock_name: quote?.name,
        tags: selectedTags,
        stop_loss: technical?.levels?.stop_loss_reference || null,
      });
      setWatchMessage("已加入观察池");
    } catch (error) {
      setWatchMessage(error instanceof Error ? error.message : "加入失败");
    }
  }

  return (
    <div className="space-y-5">
      <section className="panel p-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <div className="flex flex-wrap items-end gap-3">
              <h1 className="text-2xl font-bold text-slate-950 sm:text-3xl">{name}</h1>
              <span className="pb-1 text-sm font-semibold text-slate-500">{code}</span>
              {quote?.industry ? (
                <span className="mb-1 rounded-lg bg-sky-50 px-2 py-1 text-xs font-semibold text-sky-700">
                  {quote.industry}
                </span>
              ) : null}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <span className="text-3xl font-bold text-slate-950">{formatNumber(quote?.price)}</span>
              <span className={`text-lg font-bold ${toneByChange(quote?.change_percent)}`}>
                {formatPercent(quote?.change_percent)}
              </span>
              {status ? <span className="text-xs text-slate-500">{status}</span> : null}
            </div>
          </div>
          <div className="w-full xl:max-w-sm">
            <StockSearch compact />
          </div>
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.5fr_0.95fr]">
        <div className="panel p-4">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              {periods.map((item) => (
                <button
                  key={item.key}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
                    period === item.key ? "bg-slate-950 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                  onClick={() => setPeriod(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            {loading ? (
              <span className="inline-flex items-center gap-2 text-sm text-slate-500">
                <Loader2 className="animate-spin" size={16} />
                加载中
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 text-sm text-slate-500">
                <RefreshCw size={16} />
                MA5 / MA10 / MA20 / MA60
              </span>
            )}
          </div>
          <KLineChart data={kline} loading={loading} />
        </div>

        <div className="space-y-5">
          <AiReportPanel report={report} loading={loading} />
          <WatchlistBox
            selectedTags={selectedTags}
            setSelectedTags={setSelectedTags}
            addWatchlist={addWatchlist}
            message={watchMessage}
          />
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-4">
        <MetricCard label="成交量" value={formatMoney(quote?.volume)} />
        <MetricCard label="换手率" value={quote?.turnover_rate == null ? "暂无数据" : `${formatNumber(quote.turnover_rate)}%`} />
        <MetricCard label="市盈率 PE" value={formatNumber(quote?.pe)} />
        <MetricCard label="市净率 PB" value={formatNumber(quote?.pb)} />
      </section>

      <section className="grid gap-5 xl:grid-cols-[1fr_1fr]">
        <TechnicalPanel technical={technical} />
        <RiskScorePanel risk={risk} />
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <TradePlanForm code={code} name={quote?.name} volatility={indicators.volatility_20d} onResult={setPlanResult} />
        <PlanResult result={planResult} />
      </section>

      <section className="grid gap-5 xl:grid-cols-2">
        <FundamentalPanel fundamental={fundamental} />
        <NewsPanel news={news} />
      </section>
    </div>
  );
}

function AiReportPanel({ report, loading }: { report: AiReport | null; loading: boolean }) {
  if (loading && !report) {
    return (
      <div className="panel p-5">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="animate-spin" size={16} />
          生成风险分析
        </div>
      </div>
    );
  }
  if (!report) return <EmptyState title="暂无 AI 分析" message="数据不足或接口暂不可用。" />;
  return (
    <div className="panel p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-base font-bold text-slate-950">AI 综合分析</h2>
        <span className="rounded-lg bg-amber-50 px-3 py-1 text-sm font-bold text-amber-700">{report.conclusion}</span>
      </div>
      <div className="space-y-3">
        {Object.entries(report.sections).map(([key, value]) => (
          <div key={key} className="rounded-lg border border-slate-200 p-3">
            <div className="text-sm font-bold text-slate-900">{key}</div>
            <p className="mt-1 text-sm leading-6 text-slate-600">{value}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs leading-5 text-slate-500">{report.disclaimer}</p>
    </div>
  );
}

function WatchlistBox({
  selectedTags,
  setSelectedTags,
  addWatchlist,
  message,
}: {
  selectedTags: string[];
  setSelectedTags: (tags: string[]) => void;
  addWatchlist: () => void;
  message: string;
}) {
  function toggle(tag: string) {
    setSelectedTags(selectedTags.includes(tag) ? selectedTags.filter((item) => item !== tag) : [...selectedTags, tag]);
  }
  return (
    <div className="panel p-5">
      <h2 className="mb-3 text-base font-bold text-slate-950">加入观察池</h2>
      <div className="mb-4 flex flex-wrap gap-2">
        {tagOptions.map((tag) => (
          <button
            key={tag}
            className={`rounded-lg px-3 py-2 text-sm font-semibold ${
              selectedTags.includes(tag) ? "bg-teal-600 text-white" : "bg-slate-100 text-slate-600"
            }`}
            onClick={() => toggle(tag)}
          >
            {tag}
          </button>
        ))}
      </div>
      <button className="btn-secondary w-full" onClick={addWatchlist}>
        <BookmarkPlus size={17} />
        保存到自选股
      </button>
      {message ? <p className="mt-3 text-sm text-teal-700">{message}</p> : null}
    </div>
  );
}

function TechnicalPanel({ technical }: { technical: TechnicalAnalysis | null }) {
  if (!technical) return <EmptyState title="暂无技术分析" />;
  const indicators = technical.indicators || {};
  return (
    <div className="panel p-5">
      <h2 className="mb-4 text-base font-bold text-slate-950">技术面分析</h2>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {["ma5", "ma10", "ma20", "ma60"].map((key) => (
          <div key={key} className="rounded-lg bg-slate-50 p-3">
            <div className="text-xs uppercase text-slate-500">{key}</div>
            <div className="mt-1 text-base font-bold text-slate-950">{formatNumber(indicators[key])}</div>
          </div>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        {(technical.signals || []).map((signal) => (
          <span key={signal} className="rounded-lg bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-700">
            {signal}
          </span>
        ))}
        {technical.signals?.length === 0 ? (
          <span className="rounded-lg bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700">无突出单边信号</span>
        ) : null}
      </div>
      <div className="space-y-2">
        {technical.explanations.map((text) => (
          <p key={text} className="rounded-lg bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-700">
            {text}
          </p>
        ))}
      </div>
    </div>
  );
}

function TradePlanForm({
  code,
  name,
  volatility,
  onResult,
}: {
  code: string;
  name?: string | null;
  volatility?: number | null;
  onResult: (result: any) => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    reason: "",
    cycle: "短线",
    thesis: "",
    max_loss_percent: "",
    stop_loss_price: "",
    position_percent: "",
    gap_down_plan: "",
    pause_after_losses: true,
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    try {
      const result = await api.createTradePlan({
        stock_code: code,
        stock_name: name,
        action: "buy",
        reason: form.reason,
        cycle: form.cycle,
        thesis: form.thesis,
        max_loss_percent: Number(form.max_loss_percent) || null,
        stop_loss_price: Number(form.stop_loss_price) || null,
        position_percent: Number(form.position_percent) || null,
        gap_down_plan: form.gap_down_plan,
        pause_after_losses: form.pause_after_losses,
        volatility,
      });
      onResult(result);
    } finally {
      setSubmitting(false);
    }
  }

  function update(key: string, value: string | boolean) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  return (
    <form className="panel p-5" onSubmit={submit}>
      <div className="mb-4 flex items-center gap-2">
        <ShieldAlert size={18} className="text-teal-600" />
        <h2 className="text-base font-bold text-slate-950">生成交易计划</h2>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="sm:col-span-2">
          <span className="mb-1 block text-xs font-semibold text-slate-500">我为什么想买/卖这只股票？</span>
          <textarea className="field min-h-20" required value={form.reason} onChange={(e) => update("reason", e.target.value)} />
        </label>
        <label>
          <span className="mb-1 block text-xs font-semibold text-slate-500">交易周期</span>
          <select className="field" value={form.cycle} onChange={(e) => update("cycle", e.target.value)}>
            <option>短线</option>
            <option>中线</option>
            <option>长期</option>
          </select>
        </label>
        <label>
          <span className="mb-1 block text-xs font-semibold text-slate-500">最大可接受亏损 %</span>
          <input className="field" type="number" step="0.1" value={form.max_loss_percent} onChange={(e) => update("max_loss_percent", e.target.value)} />
        </label>
        <label className="sm:col-span-2">
          <span className="mb-1 block text-xs font-semibold text-slate-500">买入理由</span>
          <textarea className="field min-h-20" required value={form.thesis} onChange={(e) => update("thesis", e.target.value)} />
        </label>
        <label>
          <span className="mb-1 block text-xs font-semibold text-slate-500">止损价</span>
          <input className="field" type="number" step="0.01" value={form.stop_loss_price} onChange={(e) => update("stop_loss_price", e.target.value)} />
        </label>
        <label>
          <span className="mb-1 block text-xs font-semibold text-slate-500">计划仓位 %</span>
          <input className="field" type="number" step="0.1" value={form.position_percent} onChange={(e) => update("position_percent", e.target.value)} />
        </label>
        <label className="sm:col-span-2">
          <span className="mb-1 block text-xs font-semibold text-slate-500">如果明天低开 5%，我怎么办？</span>
          <textarea className="field min-h-20" required value={form.gap_down_plan} onChange={(e) => update("gap_down_plan", e.target.value)} />
        </label>
        <label className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 sm:col-span-2">
          <input
            type="checkbox"
            checked={form.pause_after_losses}
            onChange={(e) => update("pause_after_losses", e.target.checked)}
          />
          连续亏损 2 次后暂停交易
        </label>
      </div>
      <button className="btn-primary mt-4 w-full" disabled={submitting}>
        {submitting ? "生成中" : "生成计划"}
      </button>
    </form>
  );
}

function PlanResult({ result }: { result: any }) {
  if (!result) {
    return (
      <div className="panel p-5">
        <h2 className="mb-4 text-base font-bold text-slate-950">计划结果</h2>
        <EmptyState title="尚未生成" message="填写交易纪律表单后显示风险提醒和计划摘要。" />
      </div>
    );
  }
  return (
    <div className="panel p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-bold text-slate-950">计划结果</h2>
        <span className={`rounded-lg px-3 py-1 text-sm font-bold ${result.can_generate_plan ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
          {result.can_generate_plan ? "可生成" : "仅风险提醒"}
        </span>
      </div>
      <div className="space-y-2">
        {result.warnings.map((text: string) => (
          <div key={text} className="rounded-lg bg-amber-50 px-3 py-2 text-sm leading-6 text-amber-800">
            {text}
          </div>
        ))}
      </div>
      <div className="mt-4 space-y-2">
        {result.plan_summary.map((text: string) => (
          <div key={text} className="rounded-lg bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-700">
            {text}
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs leading-5 text-slate-500">{result.disclaimer}</p>
    </div>
  );
}

function FundamentalPanel({ fundamental }: { fundamental: any }) {
  const data = fundamental?.fundamental;
  const metrics = data?.metrics || {};
  return (
    <div className="panel p-5">
      <h2 className="mb-4 text-base font-bold text-slate-950">基本面</h2>
      {!data ? (
        <EmptyState title="暂无数据" message={fundamental?.message || "基本面接口已预留，数据源暂不可用。"} />
      ) : (
        <div className="space-y-4">
          <p className="text-sm leading-6 text-slate-700">{data.business || "主营业务暂无数据"}</p>
          <div className="grid grid-cols-2 gap-3">
            <MetricCard label="营收增长" value={metrics.revenue_growth == null ? "暂无数据" : `${formatNumber(metrics.revenue_growth)}%`} />
            <MetricCard label="净利润增长" value={metrics.net_profit_growth == null ? "暂无数据" : `${formatNumber(metrics.net_profit_growth)}%`} />
            <MetricCard label="毛利率" value={metrics.gross_margin == null ? "暂无数据" : `${formatNumber(metrics.gross_margin)}%`} />
            <MetricCard label="ROE" value={metrics.roe == null ? "暂无数据" : `${formatNumber(metrics.roe)}%`} />
            <MetricCard label="资产负债率" value={metrics.debt_ratio == null ? "暂无数据" : `${formatNumber(metrics.debt_ratio)}%`} />
            <MetricCard label="经营现金流" value={formatMoney(metrics.operating_cash_flow)} />
          </div>
        </div>
      )}
    </div>
  );
}

function NewsPanel({ news }: { news: any }) {
  const items = news?.news || [];
  return (
    <div className="panel p-5">
      <h2 className="mb-4 text-base font-bold text-slate-950">新闻公告</h2>
      {items.length ? (
        <div className="space-y-3">
          {items.slice(0, 6).map((item: any) => (
            <a
              key={`${item.title}-${item.published_at}`}
              href={item.url || "#"}
              target="_blank"
              rel="noreferrer"
              className="block rounded-lg border border-slate-200 p-3 transition hover:border-teal-300"
            >
              <div className="text-sm font-semibold text-slate-900">{item.title || "无标题"}</div>
              <div className="mt-1 text-xs text-slate-500">
                {item.source || "来源暂无"} · {item.published_at || "时间暂无"}
              </div>
            </a>
          ))}
        </div>
      ) : (
        <EmptyState title="暂无数据" message={news?.message || "公告、研报摘要入口将在后续阶段完善。"} />
      )}
    </div>
  );
}

