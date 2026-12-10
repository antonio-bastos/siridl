"use client";

import React from "react";
import { MapPin } from "lucide-react";
import { Badge } from "@/components/reui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BklitBarChart } from "@/components/ui/bklit-charts";
import { SectorThumbnail } from "@/components/map/sector-thumbnail";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CONCELHO_LOULE_SELECTION } from "@/models/siri-potholes";
import type { AnalyticsPayload } from "@/models/analytics-engine";
import { KpiCard } from "./kpi-card";

export const GeographicTab: React.FC<{
  data: AnalyticsPayload;
  selectedParish: string;
  onSelectParish: (parish: string) => void;
}> = ({ data, selectedParish, onSelectParish }) => {
  const { geographic } = data;
  const activeParish =
    selectedParish !== "all"
      ? geographic.parishes.find((p) => p.parish === selectedParish) ?? null
      : null;

  const pins = React.useMemo(
    () =>
      geographic.hotspots
        .filter((h) => selectedParish === "all" || h.parish === selectedParish)
        .map((h) => ({
          lat: h.lat,
          lng: h.lng,
          color:
            h.severity === "Crítica"
              ? "#ef4444"
              : h.severity === "Média"
                ? "#f59e0b"
                : "#10b981",
        })),
    [geographic.hotspots, selectedParish],
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <KpiCard
          metric={{
            id: "geo-km",
            label: "Extensão Patrulhada",
            description: "Rotas registadas em campo",
            value: geographic.totalPatrolledKm,
            decimals: 1,
            unit: "km",
            deltaPct: null,
            trendPositiveIsGood: true,
            tooltip: "Distância total acumulada das rotas de captura registadas na base de dados.",
          }}
        />
        <KpiCard
          metric={{
            id: "geo-density",
            label: "Densidade por km",
            description: "Buracos / km patrulhado",
            value: geographic.overallDensityPerKm !== null ? Number(geographic.overallDensityPerKm.toFixed(2)) : 0,
            decimals: 2,
            unit: geographic.overallDensityPerKm !== null ? "/km" : "sem rotas",
            deltaPct: null,
            trendPositiveIsGood: false,
            tooltip: "Calculado por total de buracos únicos dividido pela quilometragem patrulhada.",
          }}
        />
        <KpiCard
          metric={{
            id: "geo-parishes",
            label: "Freguesias Afetadas",
            description: activeParish ? `Selecionada: ${activeParish.parish}` : "Clique numa linha abaixo",
            value: geographic.parishes.length,
            deltaPct: null,
            trendPositiveIsGood: false,
            tooltip: "Número de freguesias com pelo menos uma anomalia no filtro atual.",
          }}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="border-border/80 shadow-xs lg:col-span-6">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-1.5 text-base">
              <MapPin className="size-4 text-primary" />
              Mapa de Pontos Críticos {activeParish ? `· ${activeParish.parish}` : ""}
            </CardTitle>
            <CardDescription>Selecione uma freguesia na tabela para filtrar a vista</CardDescription>
          </CardHeader>
          <CardContent>
            <SectorThumbnail
              selection={CONCELHO_LOULE_SELECTION}
              pins={pins}
              height={260}
              className="w-full rounded-xl border border-border/70"
            />
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-xs lg:col-span-6">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Ocorrências e Reparações por Freguesia</CardTitle>
            <CardDescription>Ativos vs. reparados nas freguesias mais afetadas</CardDescription>
          </CardHeader>
          <CardContent>
            <BklitBarChart
              data={geographic.parishes.slice(0, 8).map((p) => ({
                parish: p.parish,
                Ativos: p.active,
                Reparados: p.repaired,
              }))}
              xKey="parish"
              orientation="horizontal"
              stacked
              series={[
                { key: "Ativos", label: "Ativos", color: "var(--status-serious)" },
                { key: "Reparados", label: "Reparados", color: "var(--status-good)" },
              ]}
            />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="border-border/80 shadow-xs lg:col-span-7">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Ranking por Freguesia</CardTitle>
            <CardDescription>Clique numa freguesia para filtrar todo o painel</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Freguesia</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Críticos</TableHead>
                    <TableHead className="text-right">Recorrentes</TableHead>
                    <TableHead className="text-right">Taxa Rep.</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {geographic.parishes.map((p) => {
                    const isSel = selectedParish === p.parish;
                    return (
                      <TableRow
                        key={p.parish}
                        onClick={() => onSelectParish(isSel ? "all" : p.parish)}
                        className={`cursor-pointer ${isSel ? "bg-primary/10" : ""}`}
                      >
                        <TableCell className="font-medium">{p.parish}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums">{p.total}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums text-rose-600 dark:text-rose-400">
                          {p.critical}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">{p.recurring}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums">{p.repairRatePct}%</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-xs lg:col-span-5">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Vias Mais Afetadas</CardTitle>
            <CardDescription>Top ruas por número de ocorrências</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {geographic.topStreets.slice(0, 8).map((st) => (
              <div
                key={st.street}
                className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-foreground">{st.street}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {st.parish} · {st.roadClass}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {st.critical > 0 && (
                    <Badge variant="destructive" className="text-[10px]">
                      {st.critical} crít.
                    </Badge>
                  )}
                  <span className="font-mono font-semibold tabular-nums">{st.total}</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
