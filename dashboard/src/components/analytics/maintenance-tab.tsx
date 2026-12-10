"use client";

import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BklitAreaChart, BklitBarChart, BklitLineChart } from "@/components/ui/bklit-charts";
import type { AnalyticsPayload } from "@/models/analytics-engine";
import { KpiCard } from "./kpi-card";

export const MaintenanceTab: React.FC<{ data: AnalyticsPayload }> = ({ data }) => {
  const { maintenance } = data;

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard
          metric={{
            id: "mnt-done",
            label: "Reparações Concluídas",
            description: "Total no período",
            value: maintenance.totalRepairsCompleted,
            deltaPct: null,
            trendPositiveIsGood: true,
            tooltip: "Total de buracos únicos com estado Resolvido.",
          }}
        />
        <KpiCard
          metric={{
            id: "mnt-avg",
            label: "Tempo Médio Reparação",
            description: `Meta SLA: ${maintenance.targetSlaDays} dias`,
            value: maintenance.avgRepairDays ?? 0,
            decimals: 1,
            unit: maintenance.avgRepairDays !== null ? "dias" : "sem dados",
            deltaPct: null,
            trendPositiveIsGood: false,
            tooltip: "Média de dias entre a criação da ocorrência e a resolução.",
          }}
        />
        <KpiCard
          metric={{
            id: "mnt-rate",
            label: "Taxa de Resolução",
            description: "Reparados / Total",
            value: maintenance.repairRatePct,
            decimals: 1,
            unit: "%",
            deltaPct: null,
            trendPositiveIsGood: true,
            tooltip: "Percentagem de ocorrências resolvidas face ao total reportado.",
          }}
        />
        <KpiCard
          metric={{
            id: "mnt-backlog",
            label: "Backlog Atual",
            description: "Por resolver",
            value: maintenance.backlog,
            deltaPct: maintenance.backlogGrowthPct,
            trendPositiveIsGood: false,
            tooltip: "Ocorrências ativas ainda não concluídas.",
          }}
        />
        <KpiCard
          metric={{
            id: "mnt-sla",
            label: "Cumprimento SLA",
            description: `Dentro de ${maintenance.targetSlaDays} dias`,
            value: maintenance.withinSlaPct ?? 0,
            decimals: 1,
            unit: maintenance.withinSlaPct !== null ? "%" : "sem dados",
            deltaPct: null,
            trendPositiveIsGood: true,
            tooltip: "Percentagem de reparações concluídas dentro do prazo alvo municipal.",
          }}
        />
      </div>

      {/* SLA Progress Indicator */}
      <Card className="border-border/80 shadow-xs">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Progresso de Cumprimento de Meta (SLA {maintenance.targetSlaDays} dias)</CardTitle>
          <CardDescription>
            {maintenance.withinSlaPct !== null
              ? `${maintenance.withinSlaPct}% das reparações concluídas dentro do prazo alvo`
              : "Sem reparações concluídas suficientes para calcular o SLA"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all duration-500"
              style={{ width: `${Math.min(100, maintenance.withinSlaPct ?? 0)}%` }}
            />
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="border-border/80 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Reparações vs. Novas Entradas (Semanal)</CardTitle>
            <CardDescription>Comparação semanal nas últimas 12 semanas</CardDescription>
          </CardHeader>
          <CardContent>
            <BklitLineChart
              data={maintenance.weeklyRepairs as unknown as Record<string, string | number>[]}
              xKey="label"
              series={[
                { key: "reported", label: "Entradas", color: "var(--chart-1)" },
                { key: "repaired", label: "Reparações", color: "var(--status-good)" },
              ]}
            />
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Evolução do Backlog</CardTitle>
            <CardDescription>Acumulado semanal de pendentes</CardDescription>
          </CardHeader>
          <CardContent>
            <BklitAreaChart
              data={maintenance.weeklyRepairs as unknown as Record<string, string | number>[]}
              xKey="label"
              yKey="cumulativeBacklog"
              label="Backlog"
              color="var(--status-warning)"
            />
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/80 shadow-xs">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Desempenho por Equipa / Viatura</CardTitle>
          <CardDescription>Reparações concluídas vs. pendentes por unidade</CardDescription>
        </CardHeader>
        <CardContent>
          <BklitBarChart
            data={maintenance.teams.slice(0, 8).map((t) => ({
              team: t.team,
              Concluídas: t.repaired,
              Pendentes: t.pending,
            }))}
            xKey="team"
            orientation="horizontal"
            stacked
            series={[
              { key: "Concluídas", label: "Concluídas", color: "var(--status-good)" },
              { key: "Pendentes", label: "Pendentes", color: "var(--status-warning)" },
            ]}
          />
        </CardContent>
      </Card>
    </div>
  );
};
