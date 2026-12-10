"use client";

import React from "react";
import { scaleBand, scaleLinear } from "@visx/scale";
import { cn } from "@/lib/utils";

export interface ChartSeries {
  key: string;
  label: string;
  color: string;
  dashed?: boolean;
}

function useContainerWidth(defaultWidth = 560) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [width, setWidth] = React.useState(defaultWidth);

  React.useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      if (el.clientWidth > 0) setWidth(el.clientWidth);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return { ref, width };
}

function formatTickValue(v: number, unit?: string): string {
  const rounded = Math.abs(v) >= 100 ? Math.round(v) : Number(v.toFixed(1));
  const formatted = rounded.toLocaleString("pt-PT");
  return unit ? `${formatted}${unit}` : formatted;
}

export interface BklitLineChartProps {
  data: Record<string, string | number | null | undefined>[];
  xKey: string;
  series: ChartSeries[];
  band?: { lowerKey: string; upperKey: string; color?: string; label?: string };
  height?: number;
  unit?: string;
  emptyText?: string;
  className?: string;
}

export const BklitLineChart: React.FC<BklitLineChartProps> = ({
  data,
  xKey,
  series,
  band,
  height = 240,
  unit,
  emptyText = "Sem dados para o período selecionado.",
  className,
}) => {
  const { ref, width } = useContainerWidth();
  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null);

  if (!data.length) {
    return (
      <div className={cn("flex h-48 items-center justify-center rounded-xl border border-dashed text-xs text-muted-foreground", className)}>
        {emptyText}
      </div>
    );
  }

  const pad = { top: 14, right: 16, bottom: 28, left: 42 };
  const innerW = Math.max(120, width - pad.left - pad.right);
  const innerH = Math.max(80, height - pad.top - pad.bottom);

  let maxVal = 1;
  for (const row of data) {
    for (const s of series) {
      const v = row[s.key];
      if (typeof v === "number" && Number.isFinite(v)) maxVal = Math.max(maxVal, v);
    }
    if (band) {
      const u = row[band.upperKey];
      if (typeof u === "number" && Number.isFinite(u)) maxVal = Math.max(maxVal, u);
    }
  }

  const xScale = scaleLinear<number>({
    domain: [0, Math.max(1, data.length - 1)],
    range: [0, innerW],
  });
  const yScale = scaleLinear<number>({
    domain: [0, maxVal * 1.15],
    range: [innerH, 0],
    nice: true,
  });

  const yTicks = yScale.ticks(4);
  const xStep = Math.max(1, Math.ceil(data.length / 6));

  const buildSegments = (key: string) => {
    const segments: string[] = [];
    let current = "";
    data.forEach((row, i) => {
      const val = row[key];
      if (typeof val === "number" && Number.isFinite(val)) {
        const x = xScale(i);
        const y = yScale(val);
        current += current ? ` L${x.toFixed(1)},${y.toFixed(1)}` : `M${x.toFixed(1)},${y.toFixed(1)}`;
      } else if (current) {
        segments.push(current);
        current = "";
      }
    });
    if (current) segments.push(current);
    return segments;
  };

  // Confidence band polygon
  let bandPath = "";
  if (band) {
    const upperPts: [number, number][] = [];
    const lowerPts: [number, number][] = [];
    data.forEach((row, i) => {
      const lo = row[band.lowerKey];
      const hi = row[band.upperKey];
      if (typeof lo === "number" && typeof hi === "number") {
        upperPts.push([xScale(i), yScale(hi)]);
        lowerPts.push([xScale(i), yScale(lo)]);
      }
    });
    if (upperPts.length >= 2) {
      const top = upperPts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
      const bot = [...lowerPts]
        .reverse()
        .map(([x, y]) => `L${x.toFixed(1)},${y.toFixed(1)}`)
        .join(" ");
      bandPath = `${top} ${bot} Z`;
    }
  }

  const activeRow = hoverIdx !== null ? data[hoverIdx] : null;
  const hoverX = hoverIdx !== null ? pad.left + xScale(hoverIdx) : 0;

  return (
    <div ref={ref} className={cn("relative w-full select-none", className)}>
      <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
        <g transform={`translate(${pad.left},${pad.top})`}>
          {yTicks.map((t) => (
            <g key={t}>
              <line
                x1={0}
                x2={innerW}
                y1={yScale(t)}
                y2={yScale(t)}
                stroke="var(--border)"
                strokeDasharray="3 3"
              />
              <text
                x={-8}
                y={yScale(t) + 3}
                textAnchor="end"
                className="fill-muted-foreground text-[10px] tabular-nums"
              >
                {formatTickValue(t, unit)}
              </text>
            </g>
          ))}

          {data.map((row, i) => {
            if (i % xStep !== 0 && i !== data.length - 1) return null;
            return (
              <text
                key={i}
                x={xScale(i)}
                y={innerH + 18}
                textAnchor={i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"}
                className="fill-muted-foreground text-[10px]"
              >
                {String(row[xKey] ?? "")}
              </text>
            );
          })}

          {bandPath && (
            <path
              d={bandPath}
              fill={band?.color ?? "var(--chart-2)"}
              fillOpacity={0.14}
            />
          )}

          {series.map((s) =>
            buildSegments(s.key).map((d, idx) => (
              <path
                key={`${s.key}-${idx}`}
                d={d}
                fill="none"
                stroke={s.color}
                strokeWidth={2}
                strokeDasharray={s.dashed ? "5 4" : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )),
          )}

          {hoverIdx !== null && (
            <line
              x1={xScale(hoverIdx)}
              x2={xScale(hoverIdx)}
              y1={0}
              y2={innerH}
              stroke="var(--muted-foreground)"
              strokeOpacity={0.45}
              strokeDasharray="2 2"
            />
          )}

          {hoverIdx !== null &&
            series.map((s) => {
              const v = data[hoverIdx]?.[s.key];
              if (typeof v !== "number") return null;
              return (
                <circle
                  key={s.key}
                  cx={xScale(hoverIdx)}
                  cy={yScale(v)}
                  r={4}
                  fill={s.color}
                  stroke="var(--card)"
                  strokeWidth={2}
                />
              );
            })}

          {/* Hover hit zones */}
          {data.map((_, i) => {
            const stepW = innerW / Math.max(1, data.length);
            return (
              <rect
                key={i}
                x={Math.max(0, xScale(i) - stepW / 2)}
                y={0}
                width={stepW}
                height={innerH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
              />
            );
          })}
        </g>
      </svg>

      {activeRow && (
        <div
          className="pointer-events-none absolute top-2 z-20 rounded-lg border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md"
          style={{
            left: Math.min(Math.max(8, hoverX - 55), Math.max(8, width - 165)),
          }}
        >
          <div className="mb-1 font-semibold">{String(activeRow[xKey] ?? "")}</div>
          {series.map((s) => {
            const v = activeRow[s.key];
            if (typeof v !== "number") return null;
            return (
              <div key={s.key} className="flex items-center justify-between gap-3 tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <span className="size-2 rounded-full" style={{ background: s.color }} />
                  {s.label}
                </span>
                <span className="font-mono font-semibold">{formatTickValue(v, unit)}</span>
              </div>
            );
          })}
          {band && typeof activeRow[band.lowerKey] === "number" && typeof activeRow[band.upperKey] === "number" && (
            <div className="mt-1 border-t border-border/60 pt-1 text-[10px] text-muted-foreground tabular-nums">
              IC 95%: {formatTickValue(Number(activeRow[band.lowerKey]), unit)} –{" "}
              {formatTickValue(Number(activeRow[band.upperKey]), unit)}
            </div>
          )}
        </div>
      )}

      {/* Legend */}
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 px-2 text-xs text-muted-foreground">
        {series.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-0.5 w-3.5 rounded-full"
              style={{
                background: s.dashed ? "transparent" : s.color,
                borderTop: s.dashed ? `2px dashed ${s.color}` : undefined,
              }}
            />
            {s.label}
          </span>
        ))}
        {band?.label && (
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-3.5 rounded-xs"
              style={{ background: band.color ?? "var(--chart-2)", opacity: 0.25 }}
            />
            {band.label}
          </span>
        )}
      </div>
    </div>
  );
};

export interface BklitAreaChartProps {
  data: Record<string, string | number | null | undefined>[];
  xKey: string;
  yKey: string;
  label: string;
  color?: string;
  height?: number;
  unit?: string;
  className?: string;
}

export const BklitAreaChart: React.FC<BklitAreaChartProps> = ({
  data,
  xKey,
  yKey,
  label,
  color = "var(--chart-1)",
  height = 220,
  unit,
  className,
}) => {
  const gradId = React.useId();
  const { ref, width } = useContainerWidth();
  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null);

  if (!data.length) {
    return (
      <div className={cn("flex h-44 items-center justify-center rounded-xl border border-dashed text-xs text-muted-foreground", className)}>
        Sem dados disponíveis.
      </div>
    );
  }

  const pad = { top: 14, right: 16, bottom: 28, left: 42 };
  const innerW = Math.max(120, width - pad.left - pad.right);
  const innerH = Math.max(80, height - pad.top - pad.bottom);

  const vals = data.map((d) => (typeof d[yKey] === "number" ? (d[yKey] as number) : 0));
  const maxVal = Math.max(1, ...vals);

  const xScale = scaleLinear<number>({ domain: [0, Math.max(1, data.length - 1)], range: [0, innerW] });
  const yScale = scaleLinear<number>({ domain: [0, maxVal * 1.15], range: [innerH, 0], nice: true });

  const linePath = data
    .map((_, i) => `${i === 0 ? "M" : "L"}${xScale(i).toFixed(1)},${yScale(vals[i]).toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L${xScale(data.length - 1).toFixed(1)},${innerH} L0,${innerH} Z`;
  const xStep = Math.max(1, Math.ceil(data.length / 6));
  const hoverX = hoverIdx !== null ? pad.left + xScale(hoverIdx) : 0;

  return (
    <div ref={ref} className={cn("relative w-full select-none", className)}>
      <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.32} />
            <stop offset="100%" stopColor={color} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <g transform={`translate(${pad.left},${pad.top})`}>
          {yScale.ticks(4).map((t) => (
            <g key={t}>
              <line x1={0} x2={innerW} y1={yScale(t)} y2={yScale(t)} stroke="var(--border)" strokeDasharray="3 3" />
              <text x={-8} y={yScale(t) + 3} textAnchor="end" className="fill-muted-foreground text-[10px] tabular-nums">
                {formatTickValue(t, unit)}
              </text>
            </g>
          ))}
          {data.map((row, i) =>
            i % xStep === 0 || i === data.length - 1 ? (
              <text
                key={i}
                x={xScale(i)}
                y={innerH + 18}
                textAnchor={i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"}
                className="fill-muted-foreground text-[10px]"
              >
                {String(row[xKey] ?? "")}
              </text>
            ) : null,
          )}
          <path d={areaPath} fill={`url(#${gradId})`} />
          <path d={linePath} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" />
          {hoverIdx !== null && (
            <>
              <line
                x1={xScale(hoverIdx)}
                x2={xScale(hoverIdx)}
                y1={0}
                y2={innerH}
                stroke="var(--muted-foreground)"
                strokeOpacity={0.45}
                strokeDasharray="2 2"
              />
              <circle cx={xScale(hoverIdx)} cy={yScale(vals[hoverIdx])} r={4} fill={color} stroke="var(--card)" strokeWidth={2} />
            </>
          )}
          {data.map((_, i) => {
            const stepW = innerW / Math.max(1, data.length);
            return (
              <rect
                key={i}
                x={Math.max(0, xScale(i) - stepW / 2)}
                y={0}
                width={stepW}
                height={innerH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
              />
            );
          })}
        </g>
      </svg>

      {hoverIdx !== null && (
        <div
          className="pointer-events-none absolute top-2 z-20 rounded-lg border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md"
          style={{ left: Math.min(Math.max(8, hoverX - 50), Math.max(8, width - 150)) }}
        >
          <div className="font-semibold">{String(data[hoverIdx][xKey] ?? "")}</div>
          <div className="text-muted-foreground tabular-nums">
            {label}: <span className="font-mono font-semibold text-foreground">{formatTickValue(vals[hoverIdx], unit)}</span>
          </div>
        </div>
      )}
    </div>
  );
};

export interface BklitBarChartProps {
  data: Record<string, string | number>[];
  xKey: string;
  series: { key: string; label: string; color: string }[];
  orientation?: "vertical" | "horizontal";
  stacked?: boolean;
  height?: number;
  unit?: string;
  emptyText?: string;
  className?: string;
}

export const BklitBarChart: React.FC<BklitBarChartProps> = ({
  data,
  xKey,
  series,
  orientation = "vertical",
  stacked = false,
  height = 240,
  unit,
  emptyText = "Sem dados para apresentar.",
  className,
}) => {
  const { ref, width } = useContainerWidth();
  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null);

  if (!data.length) {
    return (
      <div className={cn("flex h-48 items-center justify-center rounded-xl border border-dashed text-xs text-muted-foreground", className)}>
        {emptyText}
      </div>
    );
  }

  if (orientation === "horizontal") {
    const maxVal = Math.max(
      1,
      ...data.map((row) =>
        stacked
          ? series.reduce((s, sr) => s + Number(row[sr.key] ?? 0), 0)
          : Math.max(...series.map((sr) => Number(row[sr.key] ?? 0))),
      ),
    );

    return (
      <div ref={ref} className={cn("space-y-2.5", className)}>
        {data.map((row, idx) => {
          const total = series.reduce((s, sr) => s + Number(row[sr.key] ?? 0), 0);
          return (
            <div key={idx} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-medium text-foreground">{String(row[xKey] ?? "")}</span>
                <span className="shrink-0 font-mono text-muted-foreground tabular-nums">
                  {formatTickValue(total, unit)}
                </span>
              </div>
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted">
                {series.map((sr) => {
                  const val = Number(row[sr.key] ?? 0);
                  const pct = Math.max(0, Math.min(100, (val / maxVal) * 100));
                  return (
                    <div
                      key={sr.key}
                      title={`${sr.label}: ${formatTickValue(val, unit)}`}
                      className="h-full transition-all duration-300 first:rounded-l-full last:rounded-r-full"
                      style={{ width: `${pct}%`, background: sr.color }}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
        {series.length > 1 && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-muted-foreground">
            {series.map((sr) => (
              <span key={sr.key} className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-xs" style={{ background: sr.color }} />
                {sr.label}
              </span>
            ))}
          </div>
        )}
      </div>
    );
  }

  const pad = { top: 14, right: 12, bottom: 28, left: 42 };
  const innerW = Math.max(120, width - pad.left - pad.right);
  const innerH = Math.max(80, height - pad.top - pad.bottom);

  const maxVal = Math.max(
    1,
    ...data.map((row) =>
      stacked
        ? series.reduce((s, sr) => s + Number(row[sr.key] ?? 0), 0)
        : Math.max(...series.map((sr) => Number(row[sr.key] ?? 0))),
    ),
  );

  const xScale = scaleBand<number>({
    domain: data.map((_, i) => i),
    range: [0, innerW],
    padding: 0.28,
  });
  const yScale = scaleLinear<number>({
    domain: [0, maxVal * 1.15],
    range: [innerH, 0],
    nice: true,
  });

  const bandW = xScale.bandwidth();
  const xStep = Math.max(1, Math.ceil(data.length / 8));

  return (
    <div ref={ref} className={cn("relative w-full select-none", className)}>
      <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
        <g transform={`translate(${pad.left},${pad.top})`}>
          {yScale.ticks(4).map((t) => (
            <g key={t}>
              <line x1={0} x2={innerW} y1={yScale(t)} y2={yScale(t)} stroke="var(--border)" strokeDasharray="3 3" />
              <text x={-8} y={yScale(t) + 3} textAnchor="end" className="fill-muted-foreground text-[10px] tabular-nums">
                {formatTickValue(t, unit)}
              </text>
            </g>
          ))}

          {data.map((row, i) => {
            const x = xScale(i) ?? 0;
            let stackTop = innerH;
            const subW = stacked ? bandW : Math.max(4, bandW / series.length);

            return (
              <g
                key={i}
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
                className="cursor-pointer"
              >
                {series.map((sr, si) => {
                  const val = Math.max(0, Number(row[sr.key] ?? 0));
                  const barH = Math.max(0, innerH - yScale(val));
                  const y = stacked ? stackTop - barH : yScale(val);
                  if (stacked) stackTop -= barH;
                  return (
                    <rect
                      key={sr.key}
                      x={stacked ? x : x + si * subW}
                      y={y}
                      width={Math.max(2, subW - (stacked ? 0 : 1))}
                      height={barH}
                      rx={3}
                      fill={sr.color}
                      opacity={hoverIdx === null || hoverIdx === i ? 0.92 : 0.45}
                    />
                  );
                })}
                {(i % xStep === 0 || i === data.length - 1) && (
                  <text x={x + bandW / 2} y={innerH + 17} textAnchor="middle" className="fill-muted-foreground text-[10px]">
                    {String(row[xKey] ?? "").slice(0, 10)}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      {hoverIdx !== null && (
        <div
          className="pointer-events-none absolute top-2 z-20 rounded-lg border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md"
          style={{ left: Math.min(Math.max(8, pad.left + (xScale(hoverIdx) ?? 0) - 40), Math.max(8, width - 160)) }}
        >
          <div className="mb-1 font-semibold">{String(data[hoverIdx][xKey] ?? "")}</div>
          {series.map((sr) => (
            <div key={sr.key} className="flex items-center justify-between gap-3 tabular-nums">
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <span className="size-2 rounded-full" style={{ background: sr.color }} />
                {sr.label}
              </span>
              <span className="font-mono font-semibold">{formatTickValue(Number(data[hoverIdx][sr.key] ?? 0), unit)}</span>
            </div>
          ))}
        </div>
      )}

      {series.length > 1 && (
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 px-2 text-xs text-muted-foreground">
          {series.map((sr) => (
            <span key={sr.key} className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-xs" style={{ background: sr.color }} />
              {sr.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

export interface BklitScatterChartProps {
  points: { x: number; y: number; label: string }[];
  xLabel: string;
  yLabel: string;
  color?: string;
  height?: number;
  className?: string;
}

export const BklitScatterChart: React.FC<BklitScatterChartProps> = ({
  points,
  xLabel,
  yLabel,
  color = "var(--chart-1)",
  height = 220,
  className,
}) => {
  const { ref, width } = useContainerWidth();
  const [hovered, setHovered] = React.useState<number | null>(null);

  if (!points.length) {
    return (
      <div className={cn("flex h-44 items-center justify-center rounded-xl border border-dashed text-xs text-muted-foreground", className)}>
        Sem pontos para dispersão.
      </div>
    );
  }

  const pad = { top: 14, right: 16, bottom: 32, left: 42 };
  const innerW = Math.max(120, width - pad.left - pad.right);
  const innerH = Math.max(80, height - pad.top - pad.bottom);

  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const xScale = scaleLinear<number>({
    domain: [Math.min(...xs) * 0.95, Math.max(1, ...xs) * 1.02],
    range: [0, innerW],
    nice: true,
  });
  const yScale = scaleLinear<number>({
    domain: [0, Math.max(1, ...ys) * 1.15],
    range: [innerH, 0],
    nice: true,
  });

  return (
    <div ref={ref} className={cn("relative w-full select-none", className)}>
      <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
        <g transform={`translate(${pad.left},${pad.top})`}>
          {yScale.ticks(4).map((t) => (
            <g key={t}>
              <line x1={0} x2={innerW} y1={yScale(t)} y2={yScale(t)} stroke="var(--border)" strokeDasharray="3 3" />
              <text x={-8} y={yScale(t) + 3} textAnchor="end" className="fill-muted-foreground text-[10px] tabular-nums">
                {t}
              </text>
            </g>
          ))}
          {xScale.ticks(5).map((t) => (
            <text key={t} x={xScale(t)} y={innerH + 16} textAnchor="middle" className="fill-muted-foreground text-[10px] tabular-nums">
              {t}
            </text>
          ))}
          <text x={innerW / 2} y={innerH + 29} textAnchor="middle" className="fill-muted-foreground text-[10px]">
            {xLabel} · {yLabel}
          </text>
          {points.map((pt, i) => (
            <circle
              key={i}
              cx={xScale(pt.x)}
              cy={yScale(pt.y)}
              r={hovered === i ? 6 : 4}
              fill={color}
              fillOpacity={hovered === i ? 1 : 0.72}
              stroke="var(--card)"
              strokeWidth={1.5}
              className="cursor-pointer transition-all"
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
            />
          ))}
        </g>
      </svg>
      {hovered !== null && points[hovered] && (
        <div className="pointer-events-none absolute top-2 right-3 z-20 rounded-lg border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md">
          <div className="font-semibold">{points[hovered].label}</div>
          <div className="text-muted-foreground tabular-nums">
            {xLabel}: {points[hovered].x} · {yLabel}: {points[hovered].y}
          </div>
        </div>
      )}
    </div>
  );
};
