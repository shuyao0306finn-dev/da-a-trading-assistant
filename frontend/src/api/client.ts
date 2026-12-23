import type {
  AiReport,
  KlineItem,
  Quote,
  RiskScore,
  StockSearchItem,
  TechnicalAnalysis,
  TradeJournalItem,
  WatchlistItem,
} from "../types";

function getApiBase() {
  if (import.meta.env.VITE_API_BASE_URL) return import.meta.env.VITE_API_BASE_URL;
  if (typeof window === "undefined") return "http://localhost:8000";
  return `${window.location.protocol}//${window.location.hostname}:8000`;
}

const API_BASE = getApiBase();

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(options?.headers || {}) },
    ...options,
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(detail || `HTTP ${response.status}`);
  }
  return response.json() as Promise<T>;
}

function qs(params: Record<string, string | number | boolean | null | undefined>): string {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  });
  return query.toString();
}

export const api = {
  health: () => request<{ status: string; akshare_available: boolean }>("/api/health"),
  searchStock: (keyword: string) =>
    request<{ data_status: string; message?: string; items: StockSearchItem[] }>(
      `/api/search_stock?${qs({ keyword })}`,
    ),
  quote: (code: string) =>
    request<{ data_status: string; message?: string; quote: Quote | null }>(
      `/api/stock_quote?${qs({ code })}`,
    ),
  kline: (code: string, period: string) =>
    request<{ data_status: string; message?: string; period: string; items: KlineItem[] }>(
      `/api/kline?${qs({ code, period, limit: 280 })}`,
    ),
  technical: (code: string, period = "daily") =>
    request<TechnicalAnalysis>(`/api/technical_analysis?${qs({ code, period })}`),
  fundamental: (code: string) => request<any>(`/api/fundamental_analysis?${qs({ code })}`),
  news: (code: string) => request<any>(`/api/news?${qs({ code })}`),
  marketSummary: () => request<any>("/api/market/summary"),
  riskScore: (code: string, positionPercent?: number | null) =>
    request<RiskScore>(`/api/risk_score?${qs({ code, position_percent: positionPercent })}`),
  aiReport: (payload: Record<string, unknown>) =>
    request<AiReport>("/api/ai_report", { method: "POST", body: JSON.stringify(payload) }),
  watchlist: () => request<{ items: WatchlistItem[] }>("/api/watchlist"),
  addWatchlist: (payload: Record<string, unknown>) =>
    request<{ item: WatchlistItem }>("/api/watchlist", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deleteWatchlist: (id: number) => request<{ ok: boolean }>(`/api/watchlist/${id}`, { method: "DELETE" }),
  createTradePlan: (payload: Record<string, unknown>) =>
    request<any>("/api/trade_plan", { method: "POST", body: JSON.stringify(payload) }),
  journals: () => request<{ items: TradeJournalItem[]; stats: any }>("/api/trade_journal"),
  createJournal: (payload: Record<string, unknown>) =>
    request<{ item: TradeJournalItem }>("/api/trade_journal", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deleteJournal: (id: number) => request<{ ok: boolean }>(`/api/trade_journal/${id}`, { method: "DELETE" }),
  settings: () => request<{ settings: any }>("/api/settings"),
  saveSettings: (payload: Record<string, unknown>) =>
    request<{ settings: any }>("/api/settings", { method: "PUT", body: JSON.stringify(payload) }),
};
