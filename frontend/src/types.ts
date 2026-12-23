export type DataStatus = "ok" | "delayed" | "unavailable" | "insufficient";

export interface StockSearchItem {
  code: string;
  name: string;
  industry?: string | null;
}

export interface Quote {
  code: string;
  name: string;
  price?: number | null;
  change_percent?: number | null;
  change_amount?: number | null;
  volume?: number | null;
  amount?: number | null;
  turnover_rate?: number | null;
  pe?: number | null;
  pb?: number | null;
  market_cap?: number | null;
  float_market_cap?: number | null;
  high?: number | null;
  low?: number | null;
  open?: number | null;
  previous_close?: number | null;
  industry?: string | null;
}

export interface KlineItem {
  date: string;
  open: number;
  close: number;
  high: number;
  low: number;
  volume?: number | null;
  amount?: number | null;
  turnover?: number | null;
  ma5?: number | null;
  ma10?: number | null;
  ma20?: number | null;
  ma60?: number | null;
}

export interface TechnicalAnalysis {
  data_status: DataStatus;
  message?: string;
  indicators: Record<string, any>;
  signals: string[];
  explanations: string[];
  levels: Record<string, number | string | null>;
}

export interface WatchlistItem {
  id: number;
  stock_code: string;
  stock_name?: string | null;
  tags: string[];
  note?: string | null;
  buy_price?: number | null;
  target_price?: number | null;
  stop_loss?: number | null;
  plan_position_percent?: number | null;
  risk_reminders: string[];
}

export interface RiskScore {
  score: number;
  level: string;
  components: Record<string, number>;
  summary: string;
  disclaimer: string;
}

export interface AiReport {
  conclusion: string;
  risk_score: RiskScore;
  sections: Record<string, string>;
  disclaimer: string;
}

export interface TradeJournalItem {
  id: number;
  stock_code: string;
  stock_name?: string | null;
  buy_date?: string | null;
  buy_price?: number | null;
  sell_date?: string | null;
  sell_price?: number | null;
  buy_reason?: string | null;
  sell_reason?: string | null;
  pnl_percent?: number | null;
  followed_plan: boolean;
  emotion?: string | null;
  summary?: string | null;
}

