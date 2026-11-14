"use client";

import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import NumberFlow, { type Format } from "@number-flow/react";
import { motion, useReducedMotion, type Transition } from "motion/react";
import { cn } from "@/lib/utils";

export interface PieData {
  label: string;
  value: number;
  color?: string;
  fill?: string;
}

const DEFAULT_PALETTE = [
  "var(--chart-1, #0ea5e9)",
  "var(--chart-2, #10b981)",
  "var(--chart-3, #f59e0b)",
  "var(--chart-4, #a855f7)",
  "var(--chart-5, #ef4444)",
];

interface PieContextValue {
  data: PieData[];
  total: number;
  size: number;
  innerRadius: number;
  outerRadius: number;
  startAngle: number;
  endAngle: number;
  hoverOffset: number;
  hoveredIndex: number | null;
  setHoveredIndex: (index: number | null) => void;
  getColor: (index: number) => string;
}

const PieContext = createContext<PieContextValue | null>(null);

function usePieContext(component: string): PieContextValue {
  const ctx = useContext(PieContext);
  if (!ctx) {
    throw new Error(`${component} must be used inside <PieChart>`);
  }
  return ctx;
}

export interface PieChartProps {
  data: PieData[];
  size?: number;
  innerRadius?: number;
  padAngle?: number;
  cornerRadius?: number;
  startAngle?: number;
  endAngle?: number;
  hoverOffset?: number;
  hoveredIndex?: number | null;
  onHoverChange?: (index: number | null) => void;
  className?: string;
  children: React.ReactNode;
}

export const PieChart: React.FC<PieChartProps> = ({
  data,
  size: fixedSize,
  innerRadius = 0,
  startAngle = -Math.PI / 2,
  endAngle = (3 * Math.PI) / 2,
  hoverOffset = 8,
  hoveredIndex: controlledHover,
  onHoverChange,
  className,
  children,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [measuredSize, setMeasuredSize] = useState<number>(fixedSize ?? 220);
  const [uncontrolledHover, setUncontrolledHover] = useState<number | null>(null);

  useEffect(() => {
    if (fixedSize !== undefined) {
      setMeasuredSize(fixedSize);
      return;
    }
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setMeasuredSize(Math.min(w, 320));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [fixedSize]);

  const hoveredIndex = controlledHover !== undefined ? controlledHover : uncontrolledHover;
  const setHoveredIndex = React.useCallback(
    (index: number | null) => {
      if (controlledHover === undefined) setUncontrolledHover(index);
      onHoverChange?.(index);
    },
    [controlledHover, onHoverChange],
  );

  const size = fixedSize ?? measuredSize;
  const total = useMemo(
    () => data.reduce((sum, d) => sum + Math.max(0, d.value), 0),
    [data],
  );
  const outerRadius = Math.max(16, size / 2 - Math.max(hoverOffset * 2.2, 14));

  const getColor = React.useCallback(
    (index: number) =>
      data[index]?.color ?? DEFAULT_PALETTE[index % DEFAULT_PALETTE.length],
    [data],
  );

  const ctxValue = useMemo<PieContextValue>(
    () => ({
      data,
      total,
      size,
      innerRadius,
      outerRadius,
      startAngle,
      endAngle,
      hoverOffset,
      hoveredIndex,
      setHoveredIndex,
      getColor,
    }),
    [
      data,
      total,
      size,
      innerRadius,
      outerRadius,
      startAngle,
      endAngle,
      hoverOffset,
      hoveredIndex,
      setHoveredIndex,
      getColor,
    ],
  );

  return (
    <PieContext.Provider value={ctxValue}>
      <div
        ref={containerRef}
        className={cn("relative inline-flex items-center justify-center select-none", className)}
        style={{ width: size, height: size }}
      >
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="overflow-visible"
          role="img"
          aria-label="Gráfico de distribuição"
        >
          {React.Children.map(children, (child) =>
            React.isValidElement(child) && child.type === PieCenter ? null : child,
          )}
        </svg>
        {/* HTML overlay slot rendered by PieCenter */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          {React.Children.map(children, (child) =>
            React.isValidElement(child) && child.type === PieCenter ? child : null,
          )}
        </div>
      </div>
    </PieContext.Provider>
  );
};

export interface PieTicksProps {
  count?: number;
  strokeWidth?: number;
  lineCap?: "round" | "butt";
  sliceGap?: number;
  hoverEffect?: "slice" | "tick";
  hoverOffset?: number;
  tickHoverOffset?: number;
  fadedOpacity?: number;
  enterTransition?: Transition;
  animate?: boolean;
  className?: string;
}

interface TickSlot {
  slotIndex: number;
  sliceIndex: number | null;
  angle: number;
}

export const PieTicks: React.FC<PieTicksProps> = ({
  count = 96,
  strokeWidth = 2.5,
  lineCap = "round",
  sliceGap = 1,
  hoverEffect = "slice",
  hoverOffset: propHoverOffset,
  tickHoverOffset: propTickHoverOffset,
  fadedOpacity = 0.3,
  animate = true,
  className,
}) => {
  const {
    data,
    total,
    size,
    innerRadius,
    outerRadius,
    startAngle,
    endAngle,
    hoverOffset: ctxHoverOffset,
    hoveredIndex,
    setHoveredIndex,
    getColor,
  } = usePieContext("PieTicks");

  const reducedMotion = useReducedMotion();
  const [hoveredTick, setHoveredTick] = useState<number | null>(null);

  const hoverOffset = propHoverOffset ?? ctxHoverOffset;
  const tickHoverOffset = propTickHoverOffset ?? hoverOffset * 2.2;
  const cx = size / 2;
  const cy = size / 2;
  const baseInner = innerRadius > 0 ? Math.max(8, innerRadius) : Math.max(12, outerRadius * 0.56);
  const baseOuter = Math.max(baseInner + 8, outerRadius);

  const slots = useMemo<TickSlot[]>(() => {
    const activeSlices = data
      .map((d, idx) => ({ value: Math.max(0, d.value), idx }))
      .filter((s) => s.value > 0);

    const sweep = endAngle - startAngle;
    if (activeSlices.length === 0 || total <= 0) {
      return [];
    }

    const totalGaps = activeSlices.length > 1 ? activeSlices.length * sliceGap : 0;
    const usableTicks = Math.max(activeSlices.length, count - totalGaps);

    // Largest-remainder allocation so every non-zero slice gets >= 1 tick and sums to usableTicks
    const rawShares = activeSlices.map((s) => (s.value / total) * usableTicks);
    const alloc = rawShares.map((r) => Math.max(1, Math.floor(r)));
    let remainder = usableTicks - alloc.reduce((a, b) => a + b, 0);

    const orderByFrac = rawShares
      .map((r, i) => ({ i, frac: r - Math.floor(r) }))
      .sort((a, b) => b.frac - a.frac);

    let cursor = 0;
    while (remainder > 0 && orderByFrac.length > 0) {
      alloc[orderByFrac[cursor % orderByFrac.length].i] += 1;
      remainder -= 1;
      cursor += 1;
    }
    while (remainder < 0) {
      const biggestIdx = alloc.reduce((best, val, i) => (val > alloc[best] ? i : best), 0);
      if (alloc[biggestIdx] <= 1) break;
      alloc[biggestIdx] -= 1;
      remainder += 1;
    }

    const result: TickSlot[] = [];
    let slotCursor = 0;
    const totalSlots = alloc.reduce((a, b) => a + b, 0) + totalGaps;

    activeSlices.forEach((slice, sIdx) => {
      const nTicks = alloc[sIdx];
      for (let t = 0; t < nTicks; t += 1) {
        const angle = startAngle + (slotCursor / totalSlots) * sweep;
        result.push({ slotIndex: slotCursor, sliceIndex: slice.idx, angle });
        slotCursor += 1;
      }
      if (activeSlices.length > 1) {
        for (let g = 0; g < sliceGap; g += 1) {
          const angle = startAngle + (slotCursor / totalSlots) * sweep;
          result.push({ slotIndex: slotCursor, sliceIndex: null, angle });
          slotCursor += 1;
        }
      }
    });

    return result;
  }, [data, total, count, sliceGap, startAngle, endAngle]);

  return (
    <g
      className={className}
      onMouseLeave={() => {
        setHoveredTick(null);
        setHoveredIndex(null);
      }}
    >
      {slots.map((slot) => {
        if (slot.sliceIndex === null) return null;

        const isSliceHovered = hoveredIndex === slot.sliceIndex;
        const isDimmed = hoveredIndex !== null && !isSliceHovered;

        let extraOut = 0;
        let widthBoost = 0;

        if (hoverEffect === "tick" && hoveredTick !== null) {
          const dist = Math.min(
            Math.abs(slot.slotIndex - hoveredTick),
            Math.max(1, count - Math.abs(slot.slotIndex - hoveredTick)),
          );
          if (dist === 0) {
            extraOut = tickHoverOffset;
            widthBoost = 1.4;
          } else if (dist === 1) {
            extraOut = tickHoverOffset * 0.55;
            widthBoost = 0.6;
          } else if (dist === 2) {
            extraOut = tickHoverOffset * 0.22;
          }
        } else if (hoverEffect === "slice" && isSliceHovered) {
          extraOut = hoverOffset;
        }

        const cos = Math.cos(slot.angle);
        const sin = Math.sin(slot.angle);
        const x1 = cx + cos * baseInner;
        const y1 = cy + sin * baseInner;
        const x2 = cx + cos * (baseOuter + extraOut);
        const y2 = cy + sin * (baseOuter + extraOut);
        const color = getColor(slot.sliceIndex);

        const targetOpacity = isDimmed ? fadedOpacity : 1;
        const mountDelay = animate && !reducedMotion ? (slot.slotIndex / Math.max(1, count)) * 0.65 : 0;

        return (
          <motion.line
            key={slot.slotIndex}
            x1={x1}
            y1={y1}
            stroke={color}
            strokeLinecap={lineCap}
            initial={
              animate && !reducedMotion
                ? { x2: x1, y2: y1, opacity: 0, strokeWidth }
                : false
            }
            animate={{
              x2,
              y2,
              opacity: targetOpacity,
              strokeWidth: strokeWidth + widthBoost,
            }}
            transition={{
              x2: { type: "spring", stiffness: 320, damping: 24 },
              y2: { type: "spring", stiffness: 320, damping: 24 },
              strokeWidth: { duration: 0.2 },
              opacity: { duration: 0.22, delay: hoveredIndex === null ? mountDelay : 0 },
            }}
            className="cursor-pointer"
            onMouseEnter={() => {
              setHoveredTick(slot.slotIndex);
              setHoveredIndex(slot.sliceIndex);
            }}
          />
        );
      })}
    </g>
  );
};

export interface PieCenterProps {
  defaultLabel?: string;
  formatOptions?: Format;
  prefix?: string;
  suffix?: string;
  valueDisplay?: "value" | "percent";
  children?: (args: {
    value: number;
    label: string;
    isHovered: boolean;
    data: PieData | null;
  }) => React.ReactNode;
  className?: string;
}

export const PieCenter: React.FC<PieCenterProps> = ({
  defaultLabel = "Total",
  formatOptions,
  prefix,
  suffix: propSuffix,
  valueDisplay = "value",
  children,
  className,
}) => {
  const { data, total, innerRadius, hoveredIndex } = usePieContext("PieCenter");
  if (innerRadius <= 0) return null;

  const isHovered = hoveredIndex !== null && data[hoveredIndex] !== undefined;
  const activeSlice = isHovered ? data[hoveredIndex] : null;
  const rawValue = activeSlice ? activeSlice.value : total;
  const displayValue =
    valueDisplay === "percent"
      ? total > 0
        ? Math.round((rawValue / total) * 100)
        : 0
      : rawValue;
  const label = activeSlice ? activeSlice.label : defaultLabel;
  const suffix = propSuffix ?? (valueDisplay === "percent" ? "%" : "");

  if (children) {
    return (
      <div className={cn("flex flex-col items-center justify-center text-center", className)}>
        {children({ value: displayValue, label, isHovered, data: activeSlice })}
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col items-center justify-center text-center", className)}>
      <div className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
        {prefix}
        <NumberFlow value={displayValue} format={formatOptions} />
        {suffix}
      </div>
      <span className="max-w-[110px] truncate text-[11px] font-medium text-muted-foreground">
        {label}
      </span>
    </div>
  );
};
