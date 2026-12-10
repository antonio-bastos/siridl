"use client";

import React from "react";
import { Info } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BklitAreaChart, BklitBarChart, BklitLineChart } from "@/components/ui/bklit-charts";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { AnalyticsPayload, ForecastHorizon } from "@/models/analytics-engine";
import { KpiCard } from "./kpi-card";

const HORIZON_OPTIONS: { value: ForecastHorizon; label: string; shortLabel: string }[] = [
  { value: "24h", label: "24h", shortLabel: "24h" },
  { value: "7d", label: "7 dias", shortLabel: "7d" },
  { value: "14d", label: "14 dias", shortLabel: "14d" },
  { value: "30d", label: "30 dias", shortLabel: "30d" },
  { value: "3m", label: "3 meses", shortLabel: "3m" },
  { value: "6m", label: "6 meses", shortLabel: "6m" },
  { value: "12m", label: "12 meses", shortLabel: "12m" },
];

export const ForecastsTab: React.FC<{
  data: AnalyticsPayload;
  horizon: ForecastHorizon;
  onHorizonChange: (h: ForecastHorizon) => void;
}> = ({ data, horizon, onHorizonChange }) => {
  const { forecast, geographic } = data;

  const demandBars = forecast.series
    .filter((p) => p.isForecast)
    .slice(0, 14)
    .map((p) => ({
      label: p.label,
      demand: Math.round(p.predicted ?? 0),
    }));

  const highRiskParishes = geographic.parishes.slice(0, 6).map((p) => ({
    parish: p.parish,
    riskScore: p.critical * 3 + p.recurring * 2 + p.active,
  }));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/80 bg-card p-3 shadow-xs">
        <div>
          <p className="text-xs font-semibold text-foreground">Horizonte de Previsão</p>
          <p className="text-[11px] text-muted-foreground">
            Método ativo: {forecast.methodLabel} · RMSE {forecast.rmse}
          </p>
        </div>
        <SegmentedControl
          value={horizon}
          onChange={(v) => onHorizonChange(v as ForecastHorizon)}
          className="w-full overflow-x-auto sm:w-auto"
          options={HORIZON_OPTIONS}
        />
      </div>

      <Alert variant={forecast.hasSufficientData ? "default" : "warning"}>
        <Info />
        <AlertTitle>Metodologia e Limitações da Previsão</AlertTitle>
        <AlertDescription>
          {forecast.limitations} Linha contínua representa observações históricas; linha tracejada
          indica projeção futura com intervalo de confiança a 95% (IC 95%).
        </AlertDescription>
      </Alert>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <KpiCard
          metric={{
            id: "fc-new",
            label: "Novos Buracos Previstos",
            description: `Horizonte ${horizon}`,
            value: forecast.expectedNewPotholes,
            deltaPct: null,
            trendPositiveIsGood: false,
            tooltip: "Soma das ocorrências únicas previstas no horizonte selecionado.",
          }}
        />
        <KpiCard
          metric={{
            id: "fc-critical",
            label: "Críticos Previstos",
            description: "Com base na taxa crítica histórica",
            value: forecast.expectedCriticalPotholes,
            deltaPct: null,
            trendPositiveIsGood: false,
            tooltip: "Estimativa de novos buracos críticos aplicando a proporção crítica observada.",
          }}
        />
        <KpiCard
          metric={{
            id: "fc-cost",
            label: "Despesa Prevista",
            description: "Custo unitário municipal estimado",
            value: forecast.predictedExpenditureEur,
            unit: "€",
            deltaPct: null,
            trendPositiveIsGood: false,
            tooltip: "Estimativa baseada no custo unitário médio por gravidade multiplicado pela procura prevista.",
          }}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="border-border/80 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Novos Buracos Esperados (Histórico vs. Previsão)</CardTitle>
            <CardDescription>Linha sólida: histórico · Tracejada: previsão com IC 95%</CardDescription>
          </CardHeader>
          <CardContent>
            <BklitLineChart
              data={forecast.series as unknown as Record<string, string | number | null>[]}
              xKey="label"
              series={[
                { key: "actual", label: "Observado", color: "var(--chart-1)" },
                { key: "predicted", label: "Previsto", color: "var(--chart-2)", dashed: true },
              ]}
              band={{ lowerKey: "lower95", upperKey: "upper95", color: "var(--chart-2)", label: "IC 95%" }}
            />
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Procura Futura de Reparações</CardTitle>
            <CardDescription>Volume esperado por período futuro</CardDescription>
          </CardHeader>
          <CardContent>
            <BklitBarChart
              data={demandBars}
              xKey="label"
              series={[{ key: "demand", label: "Reparações esperadas", color: "var(--chart-2)" }]}
            />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="border-border/80 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Backlog de Manutenção Previsto</CardTitle>
            <CardDescription>Evolução acumulada de pendentes (observado + projetado)</CardDescription>
          </CardHeader>
          <CardContent>
            <BklitAreaChart
              data={forecast.backlogSeries.map((p) => ({
                label: p.label,
                value: p.actual ?? p.predicted ?? 0,
              }))}
              xKey="label"
              yKey="value"
              label="Backlog"
              color="var(--status-warning)"
            />
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Despesa de Reparação Prevista (€)</CardTitle>
            <CardDescription>Histórico vs. projeção financeira (IC 95%)</CardDescription>
          </CardHeader>
          <CardContent>
            <BklitLineChart
              data={forecast.expenditureSeries as unknown as Record<string, string | number | null>[]}
              xKey="label"
              unit="€"
              series={[
                { key: "actual", label: "Real/Estimado", color: "var(--chart-1)" },
                { key: "predicted", label: "Previsto", color: "var(--chart-2)", dashed: true },
              ]}
              band={{ lowerKey: "lower95", upperKey: "upper95", color: "var(--chart-2)", label: "IC 95%" }}
            />
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/80 shadow-xs">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Áreas de Alto Risco Previstas (Índice por Freguesia)</CardTitle>
          <CardDescription>Pontuação ponderada por críticos, recorrentes e pendentes ativos</CardDescription>
        </CardHeader>
        <CardContent>
          <BklitBarChart
            data={highRiskParishes}
            xKey="parish"
            orientation="horizontal"
            series={[{ key: "riskScore", label: "Índice de Risco", color: "var(--status-serious)" }]}
          />
        </CardContent>
      </Card>
    </div>
  );
};
