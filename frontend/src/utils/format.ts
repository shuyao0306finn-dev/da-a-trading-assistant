export function formatNumber(value?: number | null, digits = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "暂无数据";
  return new Intl.NumberFormat("zh-CN", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(value);
}

export function formatPercent(value?: number | null): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "暂无数据";
  const sign = value > 0 ? "+" : "";
  return `${sign}${formatNumber(value)}%`;
}

export function formatMoney(value?: number | null): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "暂无数据";
  if (Math.abs(value) >= 100000000) return `${formatNumber(value / 100000000, 2)} 亿`;
  if (Math.abs(value) >= 10000) return `${formatNumber(value / 10000, 2)} 万`;
  return formatNumber(value, 2);
}

export function toneByChange(value?: number | null): string {
  if (value === null || value === undefined) return "text-slate-500";
  if (value > 0) return "text-rose-600";
  if (value < 0) return "text-emerald-600";
  return "text-slate-600";
}

export function riskTone(score?: number): string {
  if (score === undefined) return "bg-slate-100 text-slate-600";
  if (score >= 70) return "bg-rose-50 text-rose-700 ring-1 ring-rose-100";
  if (score >= 45) return "bg-amber-50 text-amber-700 ring-1 ring-amber-100";
  return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100";
}

