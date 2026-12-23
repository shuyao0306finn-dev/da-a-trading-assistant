import * as echarts from "echarts";
import { useEffect, useRef } from "react";

import type { KlineItem } from "../types";
import EmptyState from "./EmptyState";

export default function KLineChart({ data, loading }: { data: KlineItem[]; loading?: boolean }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!ref.current || data.length === 0) return;
    chartRef.current = chartRef.current || echarts.init(ref.current);
    const dates = data.map((item) => item.date);
    const candle = data.map((item) => [item.open, item.close, item.low, item.high]);
    const volume = data.map((item) => ({
      value: item.volume || 0,
      itemStyle: { color: item.close >= item.open ? "#e11d48" : "#059669" },
    }));
    const line = (key: keyof KlineItem) => data.map((item) => item[key] ?? null);
    chartRef.current.setOption(
      {
        animation: false,
        tooltip: { trigger: "axis", axisPointer: { type: "cross" } },
        legend: {
          top: 4,
          data: ["K线", "MA5", "MA10", "MA20", "MA60"],
          textStyle: { color: "#64748b", fontSize: 11 },
        },
        grid: [
          { left: 44, right: 16, top: 42, height: "58%" },
          { left: 44, right: 16, top: "76%", height: "16%" },
        ],
        xAxis: [
          { type: "category", data: dates, boundaryGap: true, axisLine: { lineStyle: { color: "#cbd5e1" } } },
          {
            type: "category",
            gridIndex: 1,
            data: dates,
            boundaryGap: true,
            axisLabel: { show: false },
            axisLine: { lineStyle: { color: "#cbd5e1" } },
          },
        ],
        yAxis: [
          { scale: true, splitLine: { lineStyle: { color: "#eef2f7" } }, axisLabel: { color: "#64748b" } },
          {
            scale: true,
            gridIndex: 1,
            splitNumber: 2,
            splitLine: { show: false },
            axisLabel: { color: "#64748b" },
          },
        ],
        dataZoom: [
          { type: "inside", xAxisIndex: [0, 1], start: 45, end: 100 },
          { show: false, xAxisIndex: [0, 1], start: 45, end: 100 },
        ],
        series: [
          {
            name: "K线",
            type: "candlestick",
            data: candle,
            itemStyle: {
              color: "#e11d48",
              color0: "#059669",
              borderColor: "#e11d48",
              borderColor0: "#059669",
            },
          },
          { name: "MA5", type: "line", data: line("ma5"), smooth: true, showSymbol: false, lineStyle: { width: 1.4, color: "#f59e0b" } },
          { name: "MA10", type: "line", data: line("ma10"), smooth: true, showSymbol: false, lineStyle: { width: 1.4, color: "#0ea5e9" } },
          { name: "MA20", type: "line", data: line("ma20"), smooth: true, showSymbol: false, lineStyle: { width: 1.4, color: "#8b5cf6" } },
          { name: "MA60", type: "line", data: line("ma60"), smooth: true, showSymbol: false, lineStyle: { width: 1.4, color: "#475569" } },
          { name: "成交量", type: "bar", xAxisIndex: 1, yAxisIndex: 1, data: volume, barWidth: "60%" },
        ],
      },
      true,
    );
    const onResize = () => chartRef.current?.resize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [data]);

  if (!loading && data.length === 0) {
    return <EmptyState title="暂无 K 线数据" message="数据源异常或该周期暂无数据。" />;
  }

  return <div ref={ref} className="h-[360px] w-full sm:h-[500px]" />;
}

