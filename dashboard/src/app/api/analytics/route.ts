import { NextRequest, NextResponse } from "next/server";
import { listPatrolRoutes, listRoadAnomalies } from "@/lib/supabase-server";
import {
  buildAnalyticsPayload,
  DEFAULT_UNIT_COSTS,
  type AnalyticsAnomalyRecord,
  type AnalyticsFilters,
  type DateRangePreset,
  type ForecastHorizon,
  type UnitCostConfig,
} from "@/models/analytics-engine";

export const dynamic = "force-dynamic";

const VALID_RANGES = new Set<DateRangePreset>(["7d", "30d", "90d", "12m", "all"]);
const VALID_HORIZONS = new Set<ForecastHorizon>(["24h", "7d", "14d", "30d", "3m", "6m", "12m"]);

function parsePositive(val: string | null, fallback: number): number {
  if (!val) return fallback;
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const rawRange = sp.get("range") as DateRangePreset | null;
  const rawHorizon = sp.get("horizon") as ForecastHorizon | null;

  const filters: AnalyticsFilters = {
    range: rawRange && VALID_RANGES.has(rawRange) ? rawRange : "30d",
    parish: sp.get("parish") || "all",
    severity: sp.get("severity") || "all",
    roadClass: sp.get("roadClass") || "all",
    status: sp.get("status") || "all",
  };
  const horizon: ForecastHorizon =
    rawHorizon && VALID_HORIZONS.has(rawHorizon) ? rawHorizon : "30d";

  const unitCosts: UnitCostConfig = {
    lowEur: parsePositive(sp.get("lowEur"), DEFAULT_UNIT_COSTS.lowEur),
    moderateEur: parsePositive(sp.get("moderateEur"), DEFAULT_UNIT_COSTS.moderateEur),
    criticalEur: parsePositive(sp.get("criticalEur"), DEFAULT_UNIT_COSTS.criticalEur),
    annualBudgetEur: parsePositive(sp.get("annualBudgetEur"), DEFAULT_UNIT_COSTS.annualBudgetEur),
  };

  try {
    const [dbRows, dbRoutes] = await Promise.all([
      listRoadAnomalies(500),
      listPatrolRoutes(100).catch(() => []),
    ]);

    const mappedRows: AnalyticsAnomalyRecord[] = dbRows.map((r) => ({
      id: r.id,
      anomaly_code: r.anomaly_code,
      anomaly_type: r.anomaly_type,
      confidence: Number(r.confidence ?? 0.9),
      coverage_pct: Number(r.coverage_pct ?? 1.5),
      severity: r.severity,
      proximity_boost: Boolean(r.proximity_boost),
      nearby_poi_name: r.nearby_poi_name,
      nearby_poi_type: r.nearby_poi_type,
      nearby_poi_distance_m: r.nearby_poi_distance_m,
      source: r.source,
      review_status: r.review_status,
      repair_status: r.repair_status,
      street_name: r.street_name,
      parish: r.parish,
      road_class: r.road_class,
      gestao: r.gestao,
      lat: Number(r.lat),
      lng: Number(r.lng),
      patrol_unit: r.patrol_unit,
      times_detected: Number(r.times_detected ?? 1),
      created_at: r.created_at,
      updated_at: r.updated_at || r.created_at,
    }));

    const mappedRoutes = dbRoutes.map((rt) => ({
      route_code: rt.route_code,
      distance_m: Number(rt.distance_m ?? 0),
      anomalies_count: Number(rt.anomalies_count ?? 0),
      iniciada_em: rt.iniciada_em,
      status: rt.status,
    }));

    const payload = buildAnalyticsPayload(
      mappedRows,
      mappedRoutes,
      filters,
      horizon,
      unitCosts,
      "supabase_postgresql",
    );

    return NextResponse.json(payload);
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Erro ao agregar dados analíticos.",
      },
      { status: 500 },
    );
  }
}
