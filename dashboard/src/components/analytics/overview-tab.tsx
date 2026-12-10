"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";
import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BklitLineChart } from "@/components/ui/bklit-charts";
import { PieCenter, PieChart, PieTicks } from "@/components/ui/pie-chart";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SectorThumbnail } from "@/components/map/sector-thumbnail";
import { CONCELHO_LOULE_SELECTION } from "@/models/siri-potholes";
import type { AnalyticsPayload, TimeGranularity } from "@/models/analytics-engine";
import { KpiCard } from "./kpi-card";

export const OverviewTab: React.FC<{ data: AnalyticsPayload }> = ({ data }) => {
  const [granularity, setGranularity] = React.useState<TimeGranularity>("day");
  const { overview, geographic } = data;

  const trendSeries =
    granularity === "day"
      ? overview.trendsDaily
      : granularity === "week"
        ? overview.trendsWeekly
        : overview.trendsMonthly;

  const totalSeverity =
    overview.severityCounts.Baixa +
    overview.severityCounts.Média +
    overview.severityCounts.Crítica;

  const pieData = [
    { label: "Baixa", value: overview.severityCounts.Baixa, color: "var(--status-good)" },
    { label: "Média", value: overview.severityCounts.Média, color: "var(--status-warning)" },
    { label: "Crítica", value: overview.severityCounts.Crítica, color: "var(--status-serious)" },
  ];

  const statusRows = [
    { label: "Pendente", count: overview.statusCounts.Pendente, color: "bg-rose-500" },
    { label: "Agendado", count: overview.statusCounts.Agendado, color: "bg-amber-500" },
    { label: "Em Reparação", count: overview.statusCounts["Em Reparação"], color: "bg-sky-500" },
    { label: "Resolvido", count: overview.statusCounts.Resolvido, color: "bg-emerald-500" },
  ];
  const totalStatuses = Math.max(
    1,
    statusRows.reduce((s, r) => s + r.count, 0),
  );

  const mapPins = React.useMemo(
    () =>
      geographic.hotspots.map((h) => ({
        lat: h.lat,
        lng: h.lng,
        color:
          h.severity === "Crítica"
            ? "#ef4444"
            : h.severity === "Média"
              ? "#f59e0b"
              : "#10b981",
      })),
    [geographic.hotspots],
  );

  return (
    <div className="flex flex-col gap-5">
      {/* 8 KPI Cards */}
      <section aria-label="Indicadores principais" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {overview.kpis.map((metric) => (
          <KpiCard key={metric.id} metric={metric} />
        ))}
      </section>

      {/* Trends + Severity Donut */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="border-border/80 shadow-xs lg:col-span-8">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
            <div>
              <CardTitle className="text-base">Tendência de Ocorrências e Reparações</CardTitle>
              <CardDescription>
                Novos buracos únicos reportados vs. reparações concluídas
              </CardDescription>
            </div>
            <SegmentedControl
              value={granularity}
              onChange={(v) => setGranularity(v as TimeGranularity)}
              className="h-8 w-auto"
              options={[
                { value: "day", label: "Diário", shortLabel: "Dia" },
                { value: "week", label: "Semanal", shortLabel: "Sem" },
                { value: "month", label: "Mensal", shortLabel: "Mês" },
              ]}
            />
          </CardHeader>
          <CardContent>
            <BklitLineChart
              data={trendSeries as unknown as Record<string, string | number>[]}
              xKey="label"
              series={[
                { key: "reported", label: "Reportados", color: "var(--chart-1)" },
                { key: "repaired", label: "Reparados", color: "var(--status-good)" },
              ]}
              height={250}
            />
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-xs lg:col-span-4">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Distribuição por Gravidade</CardTitle>
            <CardDescription>Proporção atual por nível de risco</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4">
            <PieChart data={pieData} size={185} innerRadius={56} hoverOffset={6}>
              <PieTicks count={48} />
              <PieCenter defaultLabel="Total único" />
            </PieChart>
            <div className="grid w-full grid-cols-3 gap-2 text-center text-xs">
              {pieData.map((item) => (
                <div key={item.label} className="rounded-lg border border-border/70 bg-muted/30 p-2">
                  <div className="flex items-center justify-center gap-1.5 text-muted-foreground">
                    <span className="size-2 rounded-full" style={{ background: item.color }} />
                    <span>{item.label}</span>
                  </div>
                  <div className="mt-1 font-mono text-sm font-semibold text-foreground tabular-nums">
                    {item.value}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Status Breakdown + Geographic Overview */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="border-border/80 shadow-xs lg:col-span-5">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Buracos por Estado</CardTitle>
            <CardDescription>
              Estado operacional de reparação e validação ({overview.reviewCounts.approved} validados ·{" "}
              {overview.reviewCounts.pendingReview} por rever · {overview.reviewCounts.rejected} rejeitados)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {statusRows.map((row) => {
              const pct = Math.round((row.count / totalStatuses) * 100);
              return (
                <div key={row.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground">{row.label}</span>
                    <span className="font-mono text-muted-foreground tabular-nums">
                      {row.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div className={`h-full rounded-full ${row.color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-xs lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <div>
              <CardTitle className="flex items-center gap-1.5 text-base">
                <MapPin className="size-4 text-primary" />
                Visão Geográfica (Concelho de Loulé)
              </CardTitle>
              <CardDescription>
                Distribuição espacial de {geographic.hotspots.length} ocorrências por gravidade
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild className="gap-1">
              <Link href="/map">
                Abrir Mapa Completo
                <ArrowUpRight className="size-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            <SectorThumbnail
              selection={CONCELHO_LOULE_SELECTION}
              pins={mapPins}
              height={210}
              className="w-full rounded-xl border border-border/70"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>{geographic.parishes.length} freguesias com registos ativos</span>
              <div className="flex items-center gap-3">
                <Badge variant="outline" className="gap-1.5 text-[11px]">
                  <span className="size-2 rounded-full bg-rose-500" /> Crítica
                </Badge>
                <Badge variant="outline" className="gap-1.5 text-[11px]">
                  <span className="size-2 rounded-full bg-amber-500" /> Média
                </Badge>
                <Badge variant="outline" className="gap-1.5 text-[11px]">
                  <span className="size-2 rounded-full bg-emerald-500" /> Baixa
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
