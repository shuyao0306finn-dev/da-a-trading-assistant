import { Calculator, CheckCircle2 } from "lucide-react";
import { useMemo, useState } from "react";

import MetricCard from "../components/MetricCard";
import { formatMoney, formatNumber } from "../utils/format";

const buyChecks = ["交易理由清晰", "已设置止损价", "仓位不超过上限", "不是因为别人推荐", "低开 5% 有预案"];
const sellChecks = ["触发计划条件", "不是恐慌操作", "记录卖出理由", "复盘盈亏原因", "保留现金缓冲"];

export default function Discipline() {
  const [capital, setCapital] = useState("100000");
  const [buyPrice, setBuyPrice] = useState("");
  const [stopPrice, setStopPrice] = useState("");
  const [riskPercent, setRiskPercent] = useState("2");
  const [lossPercent, setLossPercent] = useState("8");

  const position = useMemo(() => {
    const c = Number(capital);
    const buy = Number(buyPrice);
    const stop = Number(stopPrice);
    const risk = Number(riskPercent) / 100;
    if (!c || !buy || !stop || stop >= buy || !risk) return null;
    const riskBudget = c * risk;
    const shares = Math.max(0, Math.floor(riskBudget / (buy - stop) / 100) * 100);
    const amount = shares * buy;
    return { shares, amount, positionPercent: (amount / c) * 100 };
  }, [capital, buyPrice, stopPrice, riskPercent]);

  const stopReference = useMemo(() => {
    const buy = Number(buyPrice);
    const loss = Number(lossPercent) / 100;
    if (!buy || !loss) return null;
    return buy * (1 - loss);
  }, [buyPrice, lossPercent]);

  return (
    <div className="space-y-5">
      <section className="panel p-5 sm:p-6">
        <h1 className="text-2xl font-bold text-slate-950 sm:text-3xl">交易纪律</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">把风险、仓位和退出条件写清楚，再进入交易状态。</p>
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        <Checklist title="买入前检查表" items={buyChecks} />
        <Checklist title="卖出前检查表" items={sellChecks} />
      </section>

      <section className="grid gap-5 xl:grid-cols-[1fr_1fr]">
        <div className="panel p-5">
          <div className="mb-4 flex items-center gap-2">
            <Calculator size={18} className="text-teal-600" />
            <h2 className="text-base font-bold text-slate-950">仓位计算器</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="总资金" value={capital} onChange={setCapital} />
            <Input label="单笔风险 %" value={riskPercent} onChange={setRiskPercent} />
            <Input label="计划买入价" value={buyPrice} onChange={setBuyPrice} />
            <Input label="止损价" value={stopPrice} onChange={setStopPrice} />
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <MetricCard label="可买股数" value={position ? `${position.shares} 股` : "暂无数据"} />
            <MetricCard label="计划金额" value={position ? formatMoney(position.amount) : "暂无数据"} />
            <MetricCard label="仓位比例" value={position ? `${formatNumber(position.positionPercent)}%` : "暂无数据"} />
          </div>
        </div>

        <div className="panel p-5">
          <h2 className="mb-4 text-base font-bold text-slate-950">止损计算器</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="计划买入价" value={buyPrice} onChange={setBuyPrice} />
            <Input label="止损比例 %" value={lossPercent} onChange={setLossPercent} />
          </div>
          <div className="mt-4">
            <MetricCard label="止损参考价" value={stopReference ? formatNumber(stopReference) : "暂无数据"} />
          </div>
          <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm leading-6 text-amber-800">
            止损价是纪律条件，不是收益预测；计划失效时应先控制风险。
          </p>
        </div>
      </section>
    </div>
  );
}

function Checklist({ title, items }: { title: string; items: string[] }) {
  const [checked, setChecked] = useState<string[]>([]);
  return (
    <div className="panel p-5">
      <h2 className="mb-4 text-base font-bold text-slate-950">{title}</h2>
      <div className="space-y-2">
        {items.map((item) => (
          <label key={item} className="flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-3 text-sm font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={checked.includes(item)}
              onChange={(event) =>
                setChecked((current) =>
                  event.target.checked ? [...current, item] : current.filter((value) => value !== item),
                )
              }
            />
            <CheckCircle2 size={17} className={checked.includes(item) ? "text-teal-600" : "text-slate-300"} />
            {item}
          </label>
        ))}
      </div>
    </div>
  );
}

function Input({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label>
      <span className="mb-1 block text-xs font-semibold text-slate-500">{label}</span>
      <input className="field" type="number" step="0.01" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

