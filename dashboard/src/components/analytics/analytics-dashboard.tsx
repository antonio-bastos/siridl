"use client";

import React from "react";
import {
  AlertTriangle,
  BarChart3,
  Download,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  AnalyticsPayload,
  DateRangePreset,
  ForecastHorizon,
} from "@/models/analytics-engine";
import { EnvironmentalTab } from "./environmental-tab";
import { FinancialTab } from "./financial-tab";
import { ForecastsTab } from "./forecasts-tab";
import { GeographicTab } from "./geographic-tab";
import { HistoricalTab } from "./historical-tab";
import { MaintenanceTab } from "./maintenance-tab";
import { OverviewTab } from "./overview-tab";
import { SeveritySafetyTab } from "./severity-safety-tab";

export type AnalyticsTabId =
  | "overview"
  | "historical"
  | "forecasts"
  | "geographic"
  | "severity"
  | "maintenance"
  | "financial"
  | "environmental";

function exportAnalyticsCsv(payload: AnalyticsPayload) {
  const headers = [
    "ID",
    "Codigo",
    "Rua",
    "Freguesia",
    "ClasseVia",
    "Gravidade",
    "Estado",
    "Recorrencia",
    "CoberturaPct",
    "Latitude",
    "Longitude",
    "DataCriacao",
  ];
  const rows = payload.filteredRows.map((r) => [
    r.id,
    `"${r.code}"`,
    `"${r.street.replace(/"/g, '""')}"`,
    `"${r.parish}"`,
    `"${r.roadClass}"`,
    r.severity,
    r.status,
    r.timesDetected,
    r.coveragePct.toFixed(2),
    r.lat.toFixed(6),
    r.lng.toFixed(6),
    r.createdAt,
  ]);
  const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `siridl-analitica-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const AnalyticsDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = React.useState<AnalyticsTabId>("overview");
  const [range, setRange] = React.useState<DateRangePreset>("30d");
  const [parish, setParish] = React.useState<string>("all");
  const [severity, setSeverity] = React.useState<string>("all");
  const [roadClass, setRoadClass] = React.useState<string>("all");
  const [status, setStatus] = React.useState<string>("all");
  const [horizon, setHorizon] = React.useState<ForecastHorizon>("30d");

  const [data, setData] = React.useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadAnalytics = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        range,
        parish,
        severity,
        roadClass,
        status,
        horizon,
      });
      const res = await fetch(`/api/analytics?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || `HTTP ${res.status}`);
      }
      setData(json as AnalyticsPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar analítica.");
    } finally {
      setLoading(false);
    }
  }, [range, parish, severity, roadClass, status, horizon]);

  React.useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const hasFilters =
    range !== "30d" ||
    parish !== "all" ||
    severity !== "all" ||
    roadClass !== "all" ||
    status !== "all";

  const resetFilters = () => {
    setRange("30d");
    setParish("all");
    setSeverity("all");
    setRoadClass("all");
    setStatus("all");
  };

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-5 px-4 py-5 sm:px-6 lg:px-8">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
            <BarChart3 className="size-3.5" />
            Inteligência Viária · Dados Reais Supabase
          </div>
          <p className="text-sm text-muted-foreground">
            Monitorização executiva, histórico, previsões estatísticas e gestão orçamental.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadAnalytics()}
            disabled={loading}
            className="gap-1.5"
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
            Atualizar
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!data || data.filteredRows.length === 0}
            onClick={() => {
              if (!data) return;
              exportAnalyticsCsv(data);
              toast.success(`${data.filteredRows.length} registos analíticos exportados em CSV`);
            }}
            className="gap-1.5"
          >
            <Download className="size-3.5" />
            Exportar CSV
          </Button>
        </div>
      </div>

      {/* Global Filter Bar */}
      <section
        aria-label="Filtros globais de analítica"
        className="flex flex-wrap items-center gap-2 rounded-xl border border-border/80 bg-card p-3 shadow-xs"
      >
        <Select value={range} onValueChange={(v) => setRange(v as DateRangePreset)}>
          <SelectTrigger className="h-9 w-full text-xs sm:w-[145px]" aria-label="Período">
            <SelectValue placeholder="Período" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7d">Últimos 7 dias</SelectItem>
            <SelectItem value="30d">Últimos 30 dias</SelectItem>
            <SelectItem value="90d">Últimos 90 dias</SelectItem>
            <SelectItem value="12m">Últimos 12 meses</SelectItem>
            <SelectItem value="all">Todo o histórico</SelectItem>
          </SelectContent>
        </Select>

        <Select value={parish} onValueChange={setParish}>
          <SelectTrigger className="h-9 w-full text-xs sm:w-[175px]" aria-label="Freguesia">
            <SelectValue placeholder="Freguesia" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Freguesia: Todas</SelectItem>
            {(data?.filterOptions.parishes ?? []).map((p) => (
              <SelectItem key={p} value={p}>
                {p}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={severity} onValueChange={setSeverity}>
          <SelectTrigger className="h-9 w-full text-xs sm:w-[150px]" aria-label="Gravidade">
            <SelectValue placeholder="Gravidade" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Gravidade: Todas</SelectItem>
            <SelectItem value="Baixa">Baixa</SelectItem>
            <SelectItem value="Média">Média</SelectItem>
            <SelectItem value="Crítica">Crítica</SelectItem>
          </SelectContent>
        </Select>

        <Select value={roadClass} onValueChange={setRoadClass}>
          <SelectTrigger className="h-9 w-full text-xs sm:w-[165px]" aria-label="Tipo de via">
            <SelectValue placeholder="Tipo de via" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Via: Todas</SelectItem>
            {(data?.filterOptions.roadClasses ?? []).map((rc) => (
              <SelectItem key={rc} value={rc}>
                {rc}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="h-9 w-full text-xs sm:w-[160px]" aria-label="Estado">
            <SelectValue placeholder="Estado" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Estado: Todos</SelectItem>
            <SelectItem value="Pendente">Pendente</SelectItem>
            <SelectItem value="Agendado">Agendado</SelectItem>
            <SelectItem value="Em Reparação">Em Reparação</SelectItem>
            <SelectItem value="Resolvido">Resolvido</SelectItem>
          </SelectContent>
        </Select>

        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={resetFilters} className="h-9 gap-1.5 text-xs">
            <RotateCcw className="size-3.5" />
            Limpar
          </Button>
        )}
      </section>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle />
          <AlertTitle>Erro ao carregar analítica</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading && !data ? (
        <div className="space-y-4" aria-busy="true">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <Card key={i} className="py-4">
                <CardContent className="space-y-2 px-4">
                  <Skeleton className="h-3 w-28" />
                  <Skeleton className="h-7 w-16" />
                  <Skeleton className="h-3 w-36" />
                </CardContent>
              </Card>
            ))}
          </div>
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      ) : data && data.uniquePotholesCount === 0 && !hasFilters ? (
        <Card className="border-dashed py-12 text-center">
          <CardContent className="mx-auto max-w-md space-y-2">
            <p className="text-sm font-semibold text-foreground">
              Sem registos na base de dados
            </p>
            <p className="text-xs text-muted-foreground">
              Adicione ocorrências via Captura ao Vivo, Eu Participo ou Entradas para visualizar
              indicadores e previsões.
            </p>
          </CardContent>
        </Card>
      ) : (
        data && (
          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as AnalyticsTabId)}
            className="gap-4"
          >
            <div className="w-full overflow-x-auto pb-1">
              <TabsList className="h-10 w-max min-w-full">
                <TabsTrigger value="overview">Visão Geral</TabsTrigger>
                <TabsTrigger value="historical">Histórico</TabsTrigger>
                <TabsTrigger value="forecasts">Previsões</TabsTrigger>
                <TabsTrigger value="geographic">Geografia</TabsTrigger>
                <TabsTrigger value="severity">Gravidade e Segurança</TabsTrigger>
                <TabsTrigger value="maintenance">Manutenção</TabsTrigger>
                <TabsTrigger value="financial">Financeiro</TabsTrigger>
                <TabsTrigger value="environmental">Ambiente</TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="overview">
              <OverviewTab data={data} />
            </TabsContent>
            <TabsContent value="historical">
              <HistoricalTab data={data} />
            </TabsContent>
            <TabsContent value="forecasts">
              <ForecastsTab data={data} horizon={horizon} onHorizonChange={setHorizon} />
            </TabsContent>
            <TabsContent value="geographic">
              <GeographicTab data={data} selectedParish={parish} onSelectParish={setParish} />
            </TabsContent>
            <TabsContent value="severity">
              <SeveritySafetyTab data={data} />
            </TabsContent>
            <TabsContent value="maintenance">
              <MaintenanceTab data={data} />
            </TabsContent>
            <TabsContent value="financial">
              <FinancialTab data={data} />
            </TabsContent>
            <TabsContent value="environmental">
              <EnvironmentalTab data={data} />
            </TabsContent>
          </Tabs>
        )
      )}
    </div>
  );
};
