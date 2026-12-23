import type { RiskScore } from "../types";
import { riskTone } from "../utils/format";

const labels: Record<string, string> = {
  trend_risk: "趋势",
  volatility_risk: "波动",
  valuation_risk: "估值",
  fundamental_risk: "基本面",
  message_risk: "消息面",
  position_risk: "仓位",
  behavior_risk: "行为",
};

export default function RiskScorePanel({ risk }: { risk?: RiskScore | null }) {
  if (!risk) return null;
  return (
    <div className="panel p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-base font-bold text-slate-950">风险评分</h3>
        <span className={`rounded-lg px-3 py-1 text-sm font-bold ${riskTone(risk.score)}`}>{risk.score} / 100</span>
      </div>
      <p className="mb-4 text-sm leading-6 text-slate-600">{risk.summary}</p>
      <div className="space-y-3">
        {Object.entries(risk.components).map(([key, value]) => (
          <div key={key}>
            <div className="mb-1 flex justify-between text-xs text-slate-500">
              <span>{labels[key] || key}</span>
              <span>{value}</span>
            </div>
            <div className="h-2 rounded-full bg-slate-100">
              <div
                className={`h-2 rounded-full ${value >= 70 ? "bg-rose-500" : value >= 45 ? "bg-amber-500" : "bg-emerald-500"}`}
                style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

