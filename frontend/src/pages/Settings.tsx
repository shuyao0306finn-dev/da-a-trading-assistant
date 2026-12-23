import { Save } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";

import { api } from "../api/client";

export default function Settings() {
  const [form, setForm] = useState({
    data_source: "akshare",
    tushare_token: "",
    conservative_mode: true,
    risk_preference: "保守",
    default_stop_loss_percent: "8",
    max_position_percent: "30",
  });
  const [message, setMessage] = useState("");

  useEffect(() => {
    api.settings()
      .then((res) => {
        setForm({
          data_source: res.settings.data_source || "akshare",
          tushare_token: res.settings.tushare_token || "",
          conservative_mode: Boolean(res.settings.conservative_mode),
          risk_preference: res.settings.risk_preference || "保守",
          default_stop_loss_percent: String(res.settings.default_stop_loss_percent ?? 8),
          max_position_percent: String(res.settings.max_position_percent ?? 30),
        });
      })
      .catch(() => undefined);
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    await api.saveSettings({
      ...form,
      default_stop_loss_percent: Number(form.default_stop_loss_percent) || 8,
      max_position_percent: Number(form.max_position_percent) || 30,
    });
    setMessage("设置已保存");
  }

  function update(key: string, value: string | boolean) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  return (
    <div className="space-y-5">
      <section className="panel p-5 sm:p-6">
        <h1 className="text-2xl font-bold text-slate-950 sm:text-3xl">设置</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">配置数据源、风险偏好和默认交易纪律参数。</p>
      </section>

      <form className="panel max-w-3xl p-5" onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            <span className="mb-1 block text-xs font-semibold text-slate-500">数据源</span>
            <select className="field" value={form.data_source} onChange={(e) => update("data_source", e.target.value)}>
              <option value="akshare">AKShare</option>
              <option value="tushare">Tushare（预留）</option>
              <option value="ths">同花顺数据接口（预留）</option>
            </select>
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold text-slate-500">风险偏好</span>
            <select className="field" value={form.risk_preference} onChange={(e) => update("risk_preference", e.target.value)}>
              <option>保守</option>
              <option>均衡</option>
              <option>进取</option>
            </select>
          </label>
          <label className="sm:col-span-2">
            <span className="mb-1 block text-xs font-semibold text-slate-500">Tushare Token</span>
            <input className="field" value={form.tushare_token} onChange={(e) => update("tushare_token", e.target.value)} />
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold text-slate-500">默认止损 %</span>
            <input
              className="field"
              type="number"
              step="0.1"
              value={form.default_stop_loss_percent}
              onChange={(e) => update("default_stop_loss_percent", e.target.value)}
            />
          </label>
          <label>
            <span className="mb-1 block text-xs font-semibold text-slate-500">最大仓位 %</span>
            <input
              className="field"
              type="number"
              step="0.1"
              value={form.max_position_percent}
              onChange={(e) => update("max_position_percent", e.target.value)}
            />
          </label>
          <label className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 sm:col-span-2">
            <input
              type="checkbox"
              checked={form.conservative_mode}
              onChange={(e) => update("conservative_mode", e.target.checked)}
            />
            开启保守模式
          </label>
        </div>
        <button className="btn-primary mt-5">
          <Save size={17} />
          保存设置
        </button>
        {message ? <span className="ml-3 text-sm text-teal-700">{message}</span> : null}
      </form>
    </div>
  );
}

