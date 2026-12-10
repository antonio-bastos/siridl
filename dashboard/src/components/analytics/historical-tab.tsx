"use client";

import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BklitBarChart, BklitLineChart } from "@/components/ui/bklit-charts";
import type { AnalyticsPayload } from "@/models/analytics-engine";
import { KpiCard } from "./kpi-card";

export const HistoricalTab: React.FC<{ data: AnalyticsPayload }> = ({ data }) => {
  const { historical } = data;

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <KpiCard
          metric={{
            id: "hist-avg-day",
            label: "Média Diária de Registos",
            description: "Total único / dias do intervalo",
            value: historical.avgPerDay,
            decimals: 2,
            unit: "/dia",
            deltaPct: historical.growthRatePct,
            trendPositiveIsGood: false,
            tooltip: "Média de novos buracos únicos reportados por dia no período selecionado.",
          }}
        />
        <KpiCard
          metric={{
            id: "hist-growth",
            label: "Taxa de Crescimento",
            description: "Face ao período anterior",
            value: historical.growthRatePct !== null ? Number(historical.growthRatePct.toFixed(1)) : 0,
            decimals: 1,
            unit: historical.growthRatePct !== null ? "%" : "sem base",
            deltaPct: historical.growthRatePct,
            trendPositiveIsGood: false,
            tooltip: "Variação percentual entre o período atual e o período equivalente imediatamente anterior.",
          }}
        />
        <KpiCard
          metric={{
            id: "hist-detections",
            label: "Eventos de Deteção vs. Únicos",
            description: `${data.totalDetectionEvents} passagens · ${data.uniquePotholesCount} únicos`,
            value: data.uniquePotholesCount,
            deltaPct: null,
            trendPositiveIsGood: true,
            tooltip: "Registos deduplicados (buracos físicos únicos) comparados com o total de passagens/deteções.",
          }}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="border-border/80 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Registos Diários</CardTitle>
            <CardDescription>Últimos 30 dias de ocorrências únicas</CardDescription>
          </CardHeader>
          <CardContent>
            <BklitLineChart
              data={historical.daily as unknown as Record<string, string | number>[]}
              xKey="label"
              series={[{ key: "reported", label: "Reportados", color: "var(--chart-1)" }]}
            />
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Reportados vs. Reparados</CardTitle>
            <CardDescription>Comparação diária entre entradas e conclusões</CardDescription>
          </CardHeader>
          <CardContent>
            <BklitLineChart
              data={historical.daily as unknown as Record<string, string | number>[]}
              xKey="label"
              series={[
                { key: "reported", label: "Reportados", color: "var(--chart-1)" },
                { key: "repaired", label: "Reparados", color: "var(--status-good)" },
              ]}
            />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="border-border/80 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Registos Semanais</CardTitle>
            <CardDescription>Últimas 12 semanas</CardDescription>
          </CardHeader>
          <CardContent>
            <BklitBarChart
              data={historical.weekly as unknown as Record<string, string | number>[]}
              xKey="label"
              series={[{ key: "reported", label: "Reportados", color: "var(--chart-1)" }]}
            />
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Registos Mensais</CardTitle>
            <CardDescription>Últimos 12 meses</CardDescription>
          </CardHeader>
          <CardContent>
            <BklitBarChart
              data={historical.monthly as unknown as Record<string, string | number>[]}
              xKey="label"
              series={[{ key: "reported", label: "Reportados", color: "var(--chart-2)" }]}
            />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="border-border/80 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Registos por Dia da Semana</CardTitle>
            <CardDescription>Distribuição semanal (Seg–Dom)</CardDescription>
          </CardHeader>
          <CardContent>
            <BklitBarChart
              data={historical.byWeekday}
              xKey="label"
              series={[{ key: "count", label: "Ocorrências", color: "var(--chart-1)" }]}
            />
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Buracos Recorrentes por Freguesia</CardTitle>
            <CardDescription>Múltiplas deteções (&gt;1 passagem) vs. deteção única</CardDescription>
          </CardHeader>
          <CardContent>
            <BklitBarChart
              data={historical.recurringByParish}
              xKey="label"
              stacked
              series={[
                { key: "recurring", label: "Recorrentes", color: "var(--status-warning)" },
                { key: "single", label: "Únicos", color: "var(--chart-1)" },
              ]}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
