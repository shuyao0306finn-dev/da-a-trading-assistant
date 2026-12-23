import { AlertTriangle, ArrowRight, Newspaper, PlusCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { api } from "../api/client";
import EmptyState from "../components/EmptyState";
import MetricCard from "../components/MetricCard";
import StockSearch from "../components/StockSearch";
import type { TradeJournalItem, WatchlistItem } from "../types";
import { formatMoney, formatPercent, toneByChange } from "../utils/format";

export default function Dashboard() {
  const [market, setMarket] = useState<any>(null);
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [journals, setJournals] = useState<TradeJournalItem[]>([]);

  useEffect(() => {
    api.marketSummary().then(setMarket).catch(() => setMarket(null));
    api.watchlist().then((res) => setWatchlist(res.items)).catch(() => setWatchlist([]));
    api.journals().then((res) => setJournals(res.items.slice(0, 3))).catch(() => setJournals([]));
  }, []);

  const reminders = watchlist.flatMap((item) =>
    item.risk_reminders.map((text) => `${item.stock_name || item.stock_code}：${text}`),
  );

  return (
    <div className="space-y-5">
      <section className="grid gap-5 lg:grid-cols-[1.45fr_0.95fr]">
        <div className="panel p-5 sm:p-6">
          <div className="mb-5 flex flex-col gap-2">
            <h1 className="text-2xl font-bold tracking-normal text-slate-950 sm:text-3xl">今日投研工作台</h1>
            <p className="text-sm leading-6 text-slate-600">搜索股票、查看风险、把交易理由写在下单之前。</p>
          </div>
          <StockSearch />
        </div>
        <div className="panel p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-950">AI 每日市场简报</h2>
            <Newspaper size={18} className="text-teal-600" />
          </div>
          {market?.breadth ? (
            <div className="space-y-3 text-sm leading-6 text-slate-700">
              <p>
                上涨 {market.breadth.up_count} 家，下跌 {market.breadth.down_count} 家，市场成交额约{" "}
                {formatMoney(market.breadth.total_amount)}。
              </p>
              <p className="text-slate-500">{market.message || "数据可能延迟。"}</p>
            </div>
          ) : (
            <EmptyState title="暂无数据" message={market?.message || "市场情绪数据源暂不可用。"} />
          )}
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.25fr_1fr]">
        <div className="panel p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-950">大盘指数</h2>
            <span className="text-xs text-slate-500">数据可能延迟</span>
          </div>
          {market?.indexes?.length ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {market.indexes.map((item: any) => (
                <MetricCard
                  key={item.code}
                  label={item.name}
                  value={
                    <span>
                      {formatMoney(item.price)}
                      <span className={`ml-2 text-sm ${toneByChange(item.change_percent)}`}>
                        {formatPercent(item.change_percent)}
                      </span>
                    </span>
                  }
                />
              ))}
            </div>
          ) : (
            <EmptyState title="暂无指数数据" message={market?.message || "数据源暂不可用。"} />
          )}
        </div>

        <div className="panel p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-950">今日风险提醒</h2>
            <AlertTriangle size={18} className="text-amber-500" />
          </div>
          {reminders.length ? (
            <div className="space-y-2">
              {reminders.slice(0, 5).map((text) => (
                <div key={text} className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  {text}
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="暂无风险提醒" message="自选股添加后会显示计划和纪律风险。" />
          )}
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.35fr_0.9fr]">
        <div className="panel p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-950">自选股观察池</h2>
            <PlusCircle size={18} className="text-teal-600" />
          </div>
          {watchlist.length ? (
            <div className="divide-y divide-slate-100">
              {watchlist.map((item) => (
                <Link
                  key={item.id}
                  to={`/stock/${item.stock_code}`}
                  className="flex flex-col gap-2 py-3 transition hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="font-semibold text-slate-950">{item.stock_name || item.stock_code}</div>
                    <div className="text-xs text-slate-500">{item.stock_code}</div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {item.tags.map((tag) => (
                      <span key={tag} className="rounded-lg bg-teal-50 px-2 py-1 text-xs font-semibold text-teal-700">
                        {tag}
                      </span>
                    ))}
                    <ArrowRight size={18} className="text-slate-400" />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState title="观察池为空" message="进入股票详情页后可加入自选股。" />
          )}
        </div>

        <div className="panel p-5">
          <h2 className="mb-4 text-base font-bold text-slate-950">最近复盘摘要</h2>
          {journals.length ? (
            <div className="space-y-3">
              {journals.map((item) => (
                <div key={item.id} className="rounded-lg border border-slate-200 p-3">
                  <div className="flex justify-between gap-3 text-sm font-semibold text-slate-900">
                    <span>{item.stock_name || item.stock_code}</span>
                    <span className={toneByChange(item.pnl_percent)}>{formatPercent(item.pnl_percent)}</span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-500">{item.summary || "暂无复盘总结"}</p>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="暂无复盘" message="完成交易后可在复盘页记录。" />
          )}
        </div>
      </section>
    </div>
  );
}

