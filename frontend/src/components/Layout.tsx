import { BarChart3, ClipboardCheck, Home, Settings } from "lucide-react";
import { NavLink } from "react-router-dom";

const nav = [
  { to: "/", label: "首页", icon: Home },
  { to: "/discipline", label: "交易纪律", icon: ClipboardCheck },
  { to: "/journal", label: "复盘", icon: BarChart3 },
  { to: "/settings", label: "设置", icon: Settings },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/92 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <NavLink to="/" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-600 text-2xl leading-none text-white">
              🦈
            </span>
            <span>
              <span className="block text-base font-bold text-slate-950">大A鲨鱼助手</span>
              <span className="block text-xs text-slate-500">学习辅助 · 风险控制 · 复盘</span>
            </span>
          </NavLink>
          <nav className="flex gap-2 overflow-x-auto pb-1 sm:pb-0">
            {nav.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                      isActive
                        ? "bg-teal-50 text-teal-700"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`
                  }
                >
                  <Icon size={17} />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-5 sm:py-7">{children}</main>
      <footer className="mx-auto max-w-7xl px-4 pb-8 text-xs leading-6 text-slate-500">
        本工具不连接券商账户，不自动下单，不承诺收益；所有分析仅供学习和辅助决策，不构成投资建议。
      </footer>
    </div>
  );
}
