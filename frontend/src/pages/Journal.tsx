import { Plus, Trash2 } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";

import { api } from "../api/client";
import EmptyState from "../components/EmptyState";
import MetricCard from "../components/MetricCard";
import type { TradeJournalItem } from "../types";
import { formatNumber, formatPercent, toneByChange } from "../utils/format";

export default function Journal() {
  const [items, setItems] = useState<TradeJournalItem[]>([]);
  const [stats, setStats] = useState<any>({});
  const [form, setForm] = useState({
    stock_code: "",
    stock_name: "",
    buy_date: "",
    buy_price: "",
    sell_date: "",
    sell_price: "",
    buy_reason: "",
    sell_reason: "",
    followed_plan: true,
    emotion: "冷静",
    summary: "",
  });

  async function load() {
    const result = await api.journals();
    setItems(result.items);
    setStats(result.stats);
  }

  useEffect(() => {
    load().catch(() => undefined);
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    await api.createJournal({
      ...form,
      buy_price: Number(form.buy_price) || null,
      sell_price: Number(form.sell_price) || null,
    });
    setForm((current) => ({ ...current, stock_code: "", stock_name: "", buy_reason: "", sell_reason: "", summary: "" }));
    await load();
  }

  async function remove(id: number) {
    await api.deleteJournal(id);
    await load();
  }

  function update(key: string, value: string | boolean) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  return (
    <div className="space-y-5">
      <section className="panel p-5 sm:p-6">
        <h1 className="text-2xl font-bold text-slate-950 sm:text-3xl">交易复盘</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">记录每一次决策，找出重复出现的行为错误。</p>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="总交易次数" value={stats.total_trades ?? 0} />
        <MetricCard label="胜率" value={stats.win_rate == null ? "暂无数据" : `${formatNumber(stats.win_rate)}%`} />
        <MetricCard label="平均盈利" value={stats.average_profit == null ? "暂无数据" : formatPercent(stats.average_profit)} />
        <MetricCard label="最大单笔亏损" value={stats.max_single_loss == null ? "暂无数据" : formatPercent(stats.max_single_loss)} />
      </section>

      <section className="grid gap-5 xl:grid-cols-[0.9fr_1.2fr]">
        <form className="panel p-5" onSubmit={submit}>
          <div className="mb-4 flex items-center gap-2">
            <Plus size={18} className="text-teal-600" />
            <h2 className="text-base font-bold text-slate-950">新增复盘</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="股票代码" value={form.stock_code} onChange={(v) => update("stock_code", v)} required />
            <Input label="股票名称" value={form.stock_name} onChange={(v) => update("stock_name", v)} />
            <Input label="买入日期" value={form.buy_date} onChange={(v) => update("buy_date", v)} type="date" />
            <Input label="卖出日期" value={form.sell_date} onChange={(v) => update("sell_date", v)} type="date" />
            <Input label="买入价格" value={form.buy_price} onChange={(v) => update("buy_price", v)} type="number" />
            <Input label="卖出价格" value={form.sell_price} onChange={(v) => update("sell_price", v)} type="number" />
            <label className="sm:col-span-2">
              <span className="mb-1 block text-xs font-semibold text-slate-500">买入理由</span>
              <textarea className="field min-h-20" value={form.buy_reason} onChange={(e) => update("buy_reason", e.target.value)} />
            </label>
            <label className="sm:col-span-2">
              <span className="mb-1 block text-xs font-semibold text-slate-500">卖出理由</span>
              <textarea className="field min-h-20" value={form.sell_reason} onChange={(e) => update("sell_reason", e.target.value)} />
            </label>
            <label>
              <span className="mb-1 block text-xs font-semibold text-slate-500">情绪状态</span>
              <select className="field" value={form.emotion} onChange={(e) => update("emotion", e.target.value)}>
                <option>冷静</option>
                <option>焦虑</option>
                <option>贪婪</option>
                <option>恐慌</option>
                <option>后悔</option>
              </select>
            </label>
            <label className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={form.followed_plan}
                onChange={(event) => update("followed_plan", event.target.checked)}
              />
              遵守计划
            </label>
            <label className="sm:col-span-2">
              <span className="mb-1 block text-xs font-semibold text-slate-500">复盘总结</span>
              <textarea className="field min-h-24" value={form.summary} onChange={(e) => update("summary", e.target.value)} />
            </label>
          </div>
          <button className="btn-primary mt-4 w-full">保存复盘</button>
        </form>

        <div className="panel p-5">
          <h2 className="mb-4 text-base font-bold text-slate-950">交易记录</h2>
          {items.length ? (
            <div className="space-y-3">
              {items.map((item) => (
                <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="font-bold text-slate-950">{item.stock_name || item.stock_code}</div>
                      <div className="text-xs text-slate-500">
                        {item.buy_date || "买入日期暂无"} → {item.sell_date || "卖出日期暂无"}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`font-bold ${toneByChange(item.pnl_percent)}`}>{formatPercent(item.pnl_percent)}</span>
                      <button className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600" onClick={() => remove(item.id)}>
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-slate-600">{item.summary || "暂无总结"}</p>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="暂无记录" message="保存复盘后会自动统计胜率和常见错误。" />
          )}
        </div>
      </section>
    </div>
  );
}

function Input({
  label,
  value,
  onChange,
  type = "text",
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <label>
      <span className="mb-1 block text-xs font-semibold text-slate-500">{label}</span>
      <input className="field" required={required} type={type} step="0.01" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

