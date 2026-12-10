"use client";

import React from "react";
import { Info } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BklitBarChart, BklitLineChart } from "@/components/ui/bklit-charts";
import type { AnalyticsPayload } from "@/models/analytics-engine";
import { KpiCard } from "./kpi-card";

export const FinancialTab: React.FC<{ data: AnalyticsPayload }> = ({ data }) => {
  const { financial, forecast, integrations } = data;

  return (
    <div className="flex flex-col gap-5">
      {!integrations.hasAccountingLedger && (
        <Alert variant="default">
          <Info />
          <AlertTitle>Modelo de Estimativa de Custos Unitários (EUR)</AlertTitle>
          <AlertDescription>
            Valores calculados com base na tabela de referência municipal (Baixa:{" "}
            {financial.unitCosts.lowEur} € · Média: {financial.unitCosts.moderateEur} € · Crítica:{" "}
            {financial.unitCosts.criticalEur} €), uma vez que não existe ligação direta a um ERP
            financeiro.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          metric={{
            id: "fin-completed",
            label: "Despesa Executada",
            description: "Reparações concluídas",
            value: financial.completedRepairExpenditureEur,
            unit: "€",
            deltaPct: null,
            trendPositiveIsGood: false,
            tooltip: "Custo estimado das reparações já concluídas no período.",
          }}
        />
        <KpiCard
          metric={{
            id: "fin-avg",
            label: "Custo Médio / Reparação",
            description: "Despesa / concluídas",
            value: financial.avgRepairCostEur !== null ? Math.round(financial.avgRepairCostEur) : 0,
            unit: financial.avgRepairCostEur !== null ? "€" : "sem dados",
            deltaPct: null,
            trendPositiveIsGood: false,
            tooltip: "Despesa executada dividida pelo número de reparações concluídas.",
          }}
        />
        <KpiCard
          metric={{
            id: "fin-backlog",
            label: "Orçamento p/ Limpar Backlog",
            description: "Ocorrências ativas atuais",
            value: financial.backlogClearanceBudgetEur,
            unit: "€",
            deltaPct: null,
            trendPositiveIsGood: false,
            tooltip: "Custo estimado necessário para reparar todos os buracos atualmente ativos.",
          }}
        />
        <KpiCard
          metric={{
            id: "fin-remaining",
            label: "Orçamento Anual Restante",
            description: `Plafond: ${financial.unitCosts.annualBudgetEur.toLocaleString("pt-PT")} €`,
            value: financial.remainingBudgetEur,
            unit: "€",
            deltaPct: null,
            trendPositiveIsGood: true,
            tooltip: "Diferença entre o orçamento anual configurado e a despesa executada.",
          }}
        />
      </div>

      {/* Budget Progress */}
      <Card className="border-border/80 shadow-xs">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Execução Orçamental Anual</CardTitle>
          <CardDescription>
            {financial.budgetUsedPct}% utilizado ({financial.completedRepairExpenditureEur.toLocaleString("pt-PT")} € de{" "}
            {financial.unitCosts.annualBudgetEur.toLocaleString("pt-PT")} €) · Diário:{" "}
            {financial.dailyExpenditureEur.toLocaleString("pt-PT")} € · Semanal:{" "}
            {financial.weeklyExpenditureEur.toLocaleString("pt-PT")} € · Mensal:{" "}
            {financial.monthlyExpenditureEur.toLocaleString("pt-PT")} € · Previsão anual:{" "}
            {financial.predictedAnnualEur.toLocaleString("pt-PT")} €
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all duration-500"
              style={{ width: `${Math.min(100, financial.budgetUsedPct)}%` }}
            />
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="border-border/80 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Despesa Mensal Estimada (€)</CardTitle>
            <CardDescription>Últimos 12 meses de reparações concluídas</CardDescription>
          </CardHeader>
          <CardContent>
            <BklitBarChart
              data={financial.monthly as unknown as Record<string, string | number>[]}
              xKey="label"
              unit="€"
              series={[{ key: "estimatedCostEur", label: "Despesa", color: "var(--chart-1)" }]}
            />
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Despesa por Freguesia (€)</CardTitle>
            <CardDescription>Executado vs. pendente por freguesia</CardDescription>
          </CardHeader>
          <CardContent>
            <BklitBarChart
              data={financial.byParish.map((p) => ({
                parish: p.parish,
                Executado: p.completedEur,
                Pendente: p.pendingEur,
              }))}
              xKey="parish"
              orientation="horizontal"
              stacked
              unit="€"
              series={[
                { key: "Executado", label: "Executado", color: "var(--status-good)" },
                { key: "Pendente", label: "Pendente", color: "var(--status-warning)" },
              ]}
            />
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/80 shadow-xs">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Previsão de Despesa (€)</CardTitle>
          <CardDescription>
            Projeção mensal prevista: {financial.predictedMonthlyEur.toLocaleString("pt-PT")} €/mês
          </CardDescription>
        </CardHeader>
        <CardContent>
          <BklitLineChart
            data={forecast.expenditureSeries as unknown as Record<string, string | number | null>[]}
            xKey="label"
            unit="€"
            series={[
              { key: "actual", label: "Observado", color: "var(--chart-1)" },
              { key: "predicted", label: "Previsto", color: "var(--chart-2)", dashed: true },
            ]}
            band={{ lowerKey: "lower95", upperKey: "upper95", color: "var(--chart-2)", label: "IC 95%" }}
          />
        </CardContent>
      </Card>
    </div>
  );
};
