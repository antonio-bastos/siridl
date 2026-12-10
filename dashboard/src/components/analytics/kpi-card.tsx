"use client";

import React from "react";
import NumberFlow from "@number-flow/react";
import { HelpCircle, Minus, TrendingDown, TrendingUp } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { KpiMetric } from "@/models/analytics-engine";

export const KpiCard: React.FC<{ metric: KpiMetric }> = ({ metric }) => {
  const hasDelta = metric.deltaPct !== null && Number.isFinite(metric.deltaPct);
  const delta = metric.deltaPct ?? 0;
  const isNeutral = !hasDelta || Math.abs(delta) < 0.05;
  const isUp = delta > 0;
  const isGood = isNeutral ? null : metric.trendPositiveIsGood ? isUp : !isUp;

  return (
    <Card className="gap-2 border-border/80 py-4 shadow-xs">
      <CardContent className="flex flex-col gap-2 px-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-muted-foreground">{metric.label}</p>
          </div>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label={`Explicação: ${metric.label}`}
                className="shrink-0 cursor-pointer text-muted-foreground/70 transition-colors hover:text-foreground"
              >
                <HelpCircle className="size-3.5" />
              </button>
            </TooltipTrigger>
            <TooltipContent className="max-w-xs text-xs">{metric.tooltip}</TooltipContent>
          </Tooltip>
        </div>

        <div className="flex items-baseline gap-1.5">
          <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
            <NumberFlow
              locales="pt-PT"
              value={metric.value}
              format={{
                minimumFractionDigits: metric.decimals ?? 0,
                maximumFractionDigits: metric.decimals ?? 0,
              }}
            />
          </span>
          {metric.unit && (
            <span className="text-xs font-medium text-muted-foreground">{metric.unit}</span>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="truncate text-muted-foreground">{metric.description}</span>
          {hasDelta ? (
            <span
              className={cn(
                "inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums",
                isNeutral
                  ? "bg-muted text-muted-foreground"
                  : isGood
                    ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                    : "bg-rose-500/12 text-rose-700 dark:text-rose-300",
              )}
            >
              {isNeutral ? (
                <Minus className="size-2.5" />
              ) : isUp ? (
                <TrendingUp className="size-2.5" />
              ) : (
                <TrendingDown className="size-2.5" />
              )}
              {isUp ? "+" : ""}
              {delta.toFixed(1)}%
            </span>
          ) : (
            <span className="text-[10px] text-muted-foreground/70">—</span>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
