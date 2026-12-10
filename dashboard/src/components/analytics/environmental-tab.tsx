"use client";

import React from "react";
import { CloudRain } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/reui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BklitBarChart, BklitScatterChart } from "@/components/ui/bklit-charts";
import type { AnalyticsPayload } from "@/models/analytics-engine";

export const EnvironmentalTab: React.FC<{ data: AnalyticsPayload }> = ({ data }) => {
  const { environmental, integrations } = data;

  return (
    <div className="flex flex-col gap-5">
      {(!integrations.hasWeatherData || !integrations.hasTrafficData || !integrations.hasRoadAgeData) && (
        <Alert variant="warning">
          <CloudRain />
          <AlertTitle>Integrações Externas de Meteorologia e Tráfego</AlertTitle>
          <AlertDescription>
            Os indicadores de precipitação (7d/30d), temperatura média, dias de chuva intensa,
            volume de tráfego e idade do pavimento não são apresentados porque não existe fonte
            meteorológica (ex.: IPMA) ou de tráfego ligada ao backend. Apenas são exibidos os
            dados reais disponíveis na base de dados municipal.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="border-border/80 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Frequência por Tipo de Via</CardTitle>
            <CardDescription>Ocorrências totais e críticas por classificação viária</CardDescription>
          </CardHeader>
          <CardContent>
            <BklitBarChart
              data={environmental.byRoadClass}
              xKey="roadClass"
              series={[
                { key: "count", label: "Total", color: "var(--chart-1)" },
                { key: "critical", label: "Críticas", color: "var(--status-serious)" },
              ]}
            />
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Frequência por Estação do Ano</CardTitle>
            <CardDescription>Distribuição sazonal dos registos existentes</CardDescription>
          </CardHeader>
          <CardContent>
            <BklitBarChart
              data={environmental.bySeason}
              xKey="season"
              series={[{ key: "count", label: "Ocorrências", color: "var(--chart-2)" }]}
            />
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/80 shadow-xs">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Dispersão: Confiança IA (%) vs. Cobertura (%)</CardTitle>
          <CardDescription>Relação observada nos registos reais da base de dados</CardDescription>
        </CardHeader>
        <CardContent>
          <BklitScatterChart
            points={environmental.confidenceVsCoverage}
            xLabel="Confiança (%)"
            yLabel="Cobertura (%)"
            color="var(--chart-1)"
          />
        </CardContent>
      </Card>
    </div>
  );
};
