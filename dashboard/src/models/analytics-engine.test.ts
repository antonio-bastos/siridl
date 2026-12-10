import assert from "node:assert/strict";
import test from "node:test";
import {
  averageRepairCost,
  backlogChange,
  buildAnalyticsPayload,
  deduplicateAnomalies,
  forecastSeries,
  growthRatePct,
  potholeDensityPerKm,
  repairRatePct,
  safeDiv,
  type AnalyticsAnomalyRecord,
} from "./analytics-engine.ts";

test("core metric formulas handle normal values and zero denominators safely", () => {
  assert.equal(safeDiv(10, 2), 5);
  assert.equal(safeDiv(10, 0), 0);

  assert.equal(growthRatePct(15, 10), 50);
  assert.equal(growthRatePct(10, 0), null);

  assert.equal(repairRatePct(4, 10), 40);
  assert.equal(repairRatePct(0, 0), 0);

  assert.equal(potholeDensityPerKm(20, 5), 4);
  assert.equal(potholeDensityPerKm(20, 0), null);

  assert.equal(backlogChange(12, 5), 7);
  assert.equal(averageRepairCost(3200, 10), 320);
  assert.equal(averageRepairCost(3200, 0), null);
});

test("deduplicateAnomalies collapses duplicate anomaly codes and keeps highest detection count", () => {
  const rows: AnalyticsAnomalyRecord[] = [
    {
      id: 1,
      anomaly_code: "CID-001",
      anomaly_type: "Buraco no Pavimento",
      confidence: 0.9,
      coverage_pct: 2.1,
      severity: "Média",
      proximity_boost: false,
      nearby_poi_name: null,
      nearby_poi_type: null,
      nearby_poi_distance_m: null,
      source: "yolov11",
      review_status: "approved",
      repair_status: "Pendente",
      street_name: "Av. Sagres",
      parish: "Quarteira",
      road_class: "Av. Marginal",
      gestao: "Câmara Municipal de Loulé",
      lat: 37.07,
      lng: -8.1,
      patrol_unit: "Viatura #01",
      times_detected: 2,
      created_at: "2026-11-01T10:00:00Z",
      updated_at: "2026-11-01T10:00:00Z",
    },
    {
      id: 2,
      anomaly_code: "CID-001",
      anomaly_type: "Buraco no Pavimento",
      confidence: 0.95,
      coverage_pct: 2.3,
      severity: "Crítica",
      proximity_boost: false,
      nearby_poi_name: null,
      nearby_poi_type: null,
      nearby_poi_distance_m: null,
      source: "yolov11",
      review_status: "approved",
      repair_status: "Resolvido",
      street_name: "Av. Sagres",
      parish: "Quarteira",
      road_class: "Av. Marginal",
      gestao: "Câmara Municipal de Loulé",
      lat: 37.07,
      lng: -8.1,
      patrol_unit: "Viatura #01",
      times_detected: 4,
      created_at: "2026-11-01T10:00:00Z",
      updated_at: "2026-11-05T10:00:00Z",
    },
  ];

  const deduped = deduplicateAnomalies(rows);
  assert.equal(deduped.length, 1);
  assert.equal(deduped[0].repair_status, "Resolvido");
  assert.equal(deduped[0].times_detected, 4);
});

test("forecastSeries falls back to baseline rolling average when < 4 non-zero points and uses Holt smoothing when sufficient", () => {
  const sparse = forecastSeries([0, 2, 0, 1], 3);
  assert.equal(sparse.method, "baseline_rolling_avg");
  assert.equal(sparse.predictions.length, 3);
  assert.ok(sparse.predictions.every((v) => v >= 0));

  const rich = forecastSeries([2, 3, 4, 5, 6, 7, 8], 5);
  assert.equal(rich.method, "holt_damped_smoothing");
  assert.equal(rich.predictions.length, 5);
  assert.ok(rich.predictions[0] > 7);
  assert.ok(rich.upper95[4] >= rich.predictions[4]);
  assert.ok(rich.lower95[4] <= rich.predictions[4]);
});

test("buildAnalyticsPayload handles empty dataset and populated filtered dataset cleanly", () => {
  const empty = buildAnalyticsPayload(
    [],
    [],
    { range: "30d", parish: "all", severity: "all", roadClass: "all", status: "all" },
    "30d",
  );
  assert.equal(empty.uniquePotholesCount, 0);
  assert.equal(empty.overview.kpis.length, 8);
  assert.equal(empty.maintenance.repairRatePct, 0);
  assert.equal(empty.integrations.hasWeatherData, false);

  const nowMs = Date.parse("2026-11-15T12:00:00Z");
  const sample: AnalyticsAnomalyRecord[] = [
    {
      id: 1,
      anomaly_code: "A-1",
      anomaly_type: "Buraco no Pavimento",
      confidence: 0.92,
      coverage_pct: 3.1,
      severity: "Crítica",
      proximity_boost: true,
      nearby_poi_name: "Escola EB1",
      nearby_poi_type: "Escola",
      nearby_poi_distance_m: 45,
      source: "yolov11",
      review_status: "approved",
      repair_status: "Pendente",
      street_name: "Rua A",
      parish: "Quarteira",
      road_class: "Av. Marginal",
      gestao: "Câmara Municipal de Loulé",
      lat: 37.07,
      lng: -8.1,
      patrol_unit: "Equipa 1",
      times_detected: 3,
      created_at: "2026-11-14T10:00:00Z",
      updated_at: "2026-11-14T10:00:00Z",
    },
    {
      id: 2,
      anomaly_code: "A-2",
      anomaly_type: "Buraco no Pavimento",
      confidence: 0.85,
      coverage_pct: 1.1,
      severity: "Baixa",
      proximity_boost: false,
      nearby_poi_name: null,
      nearby_poi_type: null,
      nearby_poi_distance_m: null,
      source: "yolov11",
      review_status: "approved",
      repair_status: "Resolvido",
      street_name: "Rua B",
      parish: "Almancil",
      road_class: "Rua Local",
      gestao: "Câmara Municipal de Loulé",
      lat: 37.08,
      lng: -8.03,
      patrol_unit: "Equipa 1",
      times_detected: 1,
      created_at: "2026-11-10T10:00:00Z",
      updated_at: "2026-11-13T10:00:00Z",
    },
  ];

  const payload = buildAnalyticsPayload(
    sample,
    [{ route_code: "R-1", distance_m: 4000, anomalies_count: 2, iniciada_em: "2026-11-14T09:00:00Z" }],
    { range: "30d", parish: "all", severity: "all", roadClass: "all", status: "all" },
    "7d",
    undefined,
    "test",
    nowMs,
  );
  assert.equal(payload.uniquePotholesCount, 2);
  assert.equal(payload.maintenance.totalRepairsCompleted, 1);
  assert.equal(payload.maintenance.repairRatePct, 50);
  assert.equal(payload.maintenance.avgRepairDays, 3);
  assert.equal(payload.geographic.totalPatrolledKm, 4);
  assert.equal(payload.geographic.overallDensityPerKm, 0.5);
  assert.equal(payload.severitySafety.sensitiveZoneHotspots.length, 1);
});
