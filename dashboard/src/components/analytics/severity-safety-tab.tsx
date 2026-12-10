"use client";

import React from "react";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert";
import { Badge } from "@/components/reui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BklitBarChart } from "@/components/ui/bklit-charts";
import { PieCenter, PieChart, PieTicks } from "@/components/ui/pie-chart";
import type { AnalyticsPayload } from "@/models/analytics-engine";
import { KpiCard } from "./kpi-card";

export const SeveritySafetyTab: React.FC<{ data: AnalyticsPayload }> = ({ data }) => {
  const { severitySafety, integrations } = data;
  const total =
    severitySafety.counts.Baixa +
    severitySafety.counts.Média +
    severitySafety.counts.Crítica;

  const pieData = [
    { label: "Baixa", value: severitySafety.counts.Baixa, color: "var(--status-good)" },
    { label: "Média", value: severitySafety.counts.Média, color: "var(--status-warning)" },
    { label: "Crítica", value: severitySafety.counts.Crítica, color: "var(--status-serious)" },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <KpiCard
          metric={{
            id: "sev-low",
            label: "Gravidade Baixa",
            description: "Monitorização de rotina",
            value: severitySafety.counts.Baixa,
            deltaPct: null,
            trendPositiveIsGood: true,
            tooltip: "Ocorrências classificadas como Baixa.",
          }}
        />
        <KpiCard
          metric={{
            id: "sev-med",
            label: "Gravidade Média",
            description: "Agendamento recomendado",
            value: severitySafety.counts.Média,
            deltaPct: null,
            trendPositiveIsGood: false,
            tooltip: "Ocorrências classificadas como Média.",
          }}
        />
        <KpiCard
          metric={{
            id: "sev-crit",
            label: "Gravidade Crítica",
            description: "Risco estrutural / prioritário",
            value: severitySafety.counts.Crítica,
            deltaPct: null,
            trendPositiveIsGood: false,
            tooltip: "Ocorrências Críticas ou agravadas por proximidade a zonas sensíveis.",
          }}
        />
      </div>

      {!integrations.hasAccidentData && (
        <Alert variant="warning">
          <AlertTriangle />
          <AlertTitle>Registos de Sinistralidade e Danos em Veículos</AlertTitle>
          <AlertDescription>
            Não existe integração ativa com base de dados de acidentes rodoviários ou sinistros
            automóveis. A estimativa física de profundidade/largura foi desativada por política
            municipal.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="border-border/80 shadow-xs lg:col-span-5">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Distribuição de Gravidade</CardTitle>
            <CardDescription>Proporção entre faixas de risco</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4">
            <PieChart data={pieData} size={190} innerRadius={58}>
              <PieTicks count={48} />
              <PieCenter defaultLabel="Ocorrências" />
            </PieChart>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-xs lg:col-span-7">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Gravidade por Freguesia</CardTitle>
            <CardDescription>Distribuição empilhada por nível de risco</CardDescription>
          </CardHeader>
          <CardContent>
            <BklitBarChart
              data={severitySafety.byParish}
              xKey="parish"
              stacked
              series={[
                { key: "Baixa", label: "Baixa", color: "var(--status-good)" },
                { key: "Média", label: "Média", color: "var(--status-warning)" },
                { key: "Crítica", label: "Crítica", color: "var(--status-serious)" },
              ]}
            />
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/80 shadow-xs">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-1.5 text-base">
            <ShieldAlert className="size-4 text-amber-500" />
            Vias de Alto Risco (Zonas Sensíveis &lt; 100 m)
          </CardTitle>
          <CardDescription>
            Anomalias próximas de escolas, hospitais, passadeiras ou rotundas
          </CardDescription>
        </CardHeader>
        <CardContent>
          {severitySafety.sensitiveZoneHotspots.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              Nenhuma ocorrência registada junto a zonas sensíveis no filtro atual.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {severitySafety.sensitiveZoneHotspots.map((hz) => (
                <div
                  key={hz.code}
                  className="rounded-xl border border-border/70 bg-muted/25 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-muted-foreground">{hz.code}</span>
                    <Badge
                      variant={hz.severity === "Crítica" ? "destructive" : "secondary"}
                      className="text-[10px]"
                    >
                      {hz.severity}
                    </Badge>
                  </div>
                  <p className="mt-1 truncate font-medium text-foreground">{hz.street}</p>
                  <p className="mt-0.5 text-[11px] text-amber-700 dark:text-amber-300">
                    {hz.poiType}: {hz.poiName} ({hz.distanceM} m)
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
