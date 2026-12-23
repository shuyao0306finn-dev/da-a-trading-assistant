import { Search } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { api } from "../api/client";
import type { StockSearchItem } from "../types";

export default function StockSearch({ compact = false }: { compact?: boolean }) {
  const [keyword, setKeyword] = useState("");
  const [items, setItems] = useState<StockSearchItem[]>([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function submit() {
    if (!keyword.trim()) return;
    setLoading(true);
    setMessage("");
    try {
      const result = await api.searchStock(keyword.trim());
      setItems(result.items);
      setMessage(result.message || (result.items.length ? "" : "暂无数据"));
    } catch (error) {
      setItems([]);
      setMessage(error instanceof Error ? error.message : "搜索失败");
    } finally {
      setLoading(false);
    }
  }

  function openStock(item: StockSearchItem) {
    setItems([]);
    setKeyword(`${item.name} ${item.code}`);
    navigate(`/stock/${item.code}`);
  }

  return (
    <div className="relative">
      <div className={`flex gap-2 ${compact ? "" : "max-w-3xl"}`}>
        <input
          className="field h-11"
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") submit();
          }}
          placeholder="输入股票代码或名称"
        />
        <button className="btn-primary h-11 shrink-0" onClick={submit} disabled={loading}>
          <Search size={18} />
          搜索
        </button>
      </div>
      {(items.length > 0 || message) && (
        <div className="absolute left-0 right-0 top-[3.25rem] z-20 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-soft">
          {items.map((item) => (
            <button
              key={item.code}
              className="flex w-full items-center justify-between px-4 py-3 text-left text-sm hover:bg-teal-50"
              onClick={() => openStock(item)}
            >
              <span className="font-semibold text-slate-900">{item.name}</span>
              <span className="text-slate-500">{item.code}</span>
            </button>
          ))}
          {message ? <div className="border-t border-slate-100 px-4 py-3 text-xs text-slate-500">{message}</div> : null}
        </div>
      )}
    </div>
  );
}
