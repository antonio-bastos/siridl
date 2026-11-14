"use client";

import React from "react";
import { AnomalyMapWorkspace } from "@/components/map/anomaly-map-workspace";
import { LOULE_BOUNDARY } from "@/models/loule-boundary";
import {
  EMPTY_ANOMALY_FILTERS,
  sectorAuditFromParams,
  type RoadAnomaly,
  type SectorAudit,
} from "@/models/road-anomalies";

const PAGE_TITLE = "SIRI-DL — Mapa Geoespacial de Anomalias em Loulé";
const DEFAULT_AUDIT_ID = "8362dbe6-a3ea-4586-967d-955378a65ded";

const EMPTY_ROWS: RoadAnomaly[] = [];

export default function MapPage() {
  const [openAnomaly, setOpenAnomaly] = React.useState<RoadAnomaly | null>(null);

  const initialAudit = React.useMemo<SectorAudit>(() => {
    const base: SectorAudit = {
      id: DEFAULT_AUDIT_ID,
      name: "Concelho de Loulé — Município Completo",
      locality: "Concelho de Loulé",
      selection: {
        kind: "polygon",
        points: LOULE_BOUNDARY,
      },
      filters: EMPTY_ANOMALY_FILTERS,
      created_at: new Date(0).toISOString(),
    };

    if (typeof window === "undefined" || !window.location.search) {
      return base;
    }

    const parsed = sectorAuditFromParams(new URLSearchParams(window.location.search));
    const hasCustomFilters =
      parsed.filters.types.length > 0 ||
      parsed.filters.roadClasses.length > 0 ||
      parsed.filters.statuses.length > 0 ||
      parsed.filters.patrolKinds.length > 0 ||
      parsed.filters.areaMin !== undefined ||
      parsed.filters.areaMax !== undefined ||
      parsed.filters.confidenceMin !== undefined ||
      parsed.filters.confidenceMax !== undefined ||
      parsed.filters.passesMin !== undefined ||
      parsed.filters.detectedWithinDays !== undefined;

    return {
      ...base,
      selection: parsed.selection ?? base.selection,
      filters: hasCustomFilters ? parsed.filters : base.filters ?? EMPTY_ANOMALY_FILTERS,
    };
  }, []);

  React.useEffect(() => {
    document.title = openAnomaly
      ? `#${openAnomaly.reference} · ${openAnomaly.street} — SIRI-DL`
      : PAGE_TITLE;
  }, [openAnomaly]);

  return (
    <AnomalyMapWorkspace
      initialAnomalies={EMPTY_ROWS}
      repairedPool={EMPTY_ROWS}
      initialAudit={initialAudit}
      initialAnomalyId={null}
      onOpenAnomalyChange={setOpenAnomaly}
    />
  );
}
