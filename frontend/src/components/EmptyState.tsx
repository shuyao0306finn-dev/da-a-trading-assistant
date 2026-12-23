import { AlertCircle } from "lucide-react";

export default function EmptyState({ title = "暂无数据", message }: { title?: string; message?: string }) {
  return (
    <div className="flex min-h-32 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
      <AlertCircle className="text-slate-400" size={24} />
      <div className="text-sm font-semibold text-slate-700">{title}</div>
      {message ? <div className="max-w-md text-xs leading-5 text-slate-500">{message}</div> : null}
    </div>
  );
}

