import type { DbPatrolRoute, PatrolRoutePoint } from "@/lib/supabase-server";

function buildPoints(
  coords: readonly [number, number][],
  startedAtMs: number,
  stepMs: number,
  baseSpeedKmh: number,
): PatrolRoutePoint[] {
  return coords.map(([lat, lng], idx) => ({
    lat,
    lng,
    ts: new Date(startedAtMs + idx * stepMs).toISOString(),
    speed_kmh: Math.round((baseSpeedKmh + ((idx % 3) - 1) * 4) * 10) / 10,
    accuracy_m: 4 + (idx % 3),
  }));
}

export function getDummyPatrolRoutes(nowMs = Date.now()): DbPatrolRoute[] {
  const min = 60_000;
  const hour = 3_600_000;

  // 1. <1h (emerald) — Quarteira Marginal & Vasco da Gama
  const r1Start = nowMs - 42 * min;
  const r1End = nowMs - 24 * min;
  const r1Coords: [number, number][] = [
    [37.0658, -8.1062],
    [37.0667, -8.1039],
    [37.0675, -8.1018], // 00101
    [37.0686, -8.1005],
    [37.0699, -8.0994], // 00102
    [37.0710, -8.0976],
    [37.0718, -8.0958], // 00104
    [37.0729, -8.0939],
  ];

  // 2. <6h (sky) — Loulé Centro (Av. Marçal Pacheco / EN125)
  const r2Start = nowMs - 3.6 * hour;
  const r2End = nowMs - 3.2 * hour;
  const r2Coords: [number, number][] = [
    [37.1362, -8.0278],
    [37.1376, -8.0251],
    [37.1389, -8.0229],
    [37.1398, -8.0204],
    [37.1407, -8.0176],
    [37.1419, -8.0148],
    [37.1431, -8.0121],
  ];

  // 3. <24h (amber) — Vilamoura (Av. Tivoli & Marina)
  const r3Start = nowMs - 14.5 * hour;
  const r3End = nowMs - 14.0 * hour;
  const r3Coords: [number, number][] = [
    [37.0785, -8.1182],
    [37.0771, -8.1154],
    [37.0761, -8.1131],
    [37.0752, -8.1112], // 00103
    [37.0744, -8.1139],
    [37.0736, -8.1168],
    [37.0728, -8.1194],
  ];

  // 4. >24h (violet) — Almancil / EN125
  const r4Start = nowMs - 41 * hour;
  const r4End = nowMs - 40.3 * hour;
  const r4Coords: [number, number][] = [
    [37.0861, -8.0412],
    [37.0868, -8.0375],
    [37.0875, -8.0338],
    [37.0882, -8.0301],
    [37.0889, -8.0265],
    [37.0894, -8.0229],
  ];

  return [
    {
      id: 9001,
      route_code: "ROTA-QTR-001",
      device_id: "s22u-fleet-01",
      iniciada_em: new Date(r1Start).toISOString(),
      terminada_em: new Date(r1End).toISOString(),
      status: "completed",
      distance_m: 1420,
      anomalies_count: 3,
      anomaly_codes: ["00101", "00102", "00104"],
      points: buildPoints(r1Coords, r1Start, 120_000, 32),
      created_at: new Date(r1Start).toISOString(),
      updated_at: new Date(r1End).toISOString(),
    },
    {
      id: 9002,
      route_code: "ROTA-LLE-002",
      device_id: "pixel8-rsu-03",
      iniciada_em: new Date(r2Start).toISOString(),
      terminada_em: new Date(r2End).toISOString(),
      status: "completed",
      distance_m: 1680,
      anomalies_count: 2,
      anomaly_codes: ["00105", "00106"],
      points: buildPoints(r2Coords, r2Start, 180_000, 28),
      created_at: new Date(r2Start).toISOString(),
      updated_at: new Date(r2End).toISOString(),
    },
    {
      id: 9003,
      route_code: "ROTA-VLM-003",
      device_id: "s22u-fleet-02",
      iniciada_em: new Date(r3Start).toISOString(),
      terminada_em: new Date(r3End).toISOString(),
      status: "completed",
      distance_m: 1540,
      anomalies_count: 1,
      anomaly_codes: ["00103"],
      points: buildPoints(r3Coords, r3Start, 210_000, 35),
      created_at: new Date(r3Start).toISOString(),
      updated_at: new Date(r3End).toISOString(),
    },
    {
      id: 9004,
      route_code: "ROTA-ALM-004",
      device_id: "iphone15-patrol-02",
      iniciada_em: new Date(r4Start).toISOString(),
      terminada_em: new Date(r4End).toISOString(),
      status: "completed",
      distance_m: 1790,
      anomalies_count: 2,
      anomaly_codes: ["00107", "00108"],
      points: buildPoints(r4Coords, r4Start, 240_000, 44),
      created_at: new Date(r4Start).toISOString(),
      updated_at: new Date(r4End).toISOString(),
    },
  ];
}
