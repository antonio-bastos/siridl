import { NextResponse } from "next/server";
import { listRoadAnomalies } from "@/lib/supabase-server";
import type { AnomalyType, PatrolUnitKind } from "@/models/road-anomalies";

const REPAIR_STATUS_MAP: Record<string, "pending" | "scheduled" | "in_progress" | "repaired"> = {
  Pendente: "pending",
  Agendado: "scheduled",
  "Em Reparação": "in_progress",
  Resolvido: "repaired",
};

const ANOMALY_TYPE_MAP: Record<string, AnomalyType> = {
  "Buraco no Pavimento": "pothole",
  "Fissura Longitudinal": "cracking",
  "Fissuração em Pele de Crocodilo": "cracking",
  "Fissura em Pele de Crocodilo": "cracking",
  "Tampa de Esgoto Desnivelada": "manhole",
  "Tampa de Saneamento Abatida": "manhole",
  "Abatimento de Berma": "subsidence",
  "Deformação / Rodeira": "subsidence",
  "Desagregação Superficial": "ravelling",
  pothole: "pothole",
  cracking: "cracking",
  manhole: "manhole",
  subsidence: "subsidence",
  ravelling: "ravelling",
};

const PATROL_KIND_SET = new Set<PatrolUnitKind>([
  "fleet_patrol",
  "rsu_truck",
  "drone_survey",
]);

export async function GET() {
  try {
    const rows = await listRoadAnomalies(500);
    const anomalies = rows.map((r) => {
      const boxes = Array.isArray(r.bbox) ? r.bbox : [];
      const patrolKind: PatrolUnitKind = PATROL_KIND_SET.has(r.patrol_kind as PatrolUnitKind)
        ? (r.patrol_kind as PatrolUnitKind)
        : "fleet_patrol";

      return {
        id: r.id,
        reference: r.anomaly_code,
        source: r.source || "yolov11",
        title: r.title || `${r.anomaly_type} · ${r.street_name}`,
        anomaly_type: ANOMALY_TYPE_MAP[r.anomaly_type] ?? "pothole",
        repair_status: REPAIR_STATUS_MAP[r.repair_status] || "pending",
        detection_count: Math.max(1, boxes.length || r.times_detected || 1),
        patrol_passes: Math.max(1, r.times_detected || 1),
        road_class: r.road_class || "Rua Local",
        roadnumber: r.roadnumber,
        categoria: r.categoria,
        gestao: r.gestao,
        n_vias: r.n_vias,
        sla_exempt: r.sla_exempt,
        lane_width_cm: 350,
        district: "Faro",
        city: "Loulé",
        locality: r.parish,
        parish: r.parish,
        street: r.street_name,
        latitude: r.lat,
        longitude: r.lng,
        patrol_unit: r.patrol_unit || "Viatura Fiscalização #01",
        patrol_kind: patrolKind,
        first_seen_at: r.created_at,
        last_seen_at: r.updated_at || r.created_at,
        detected_at: r.created_at,
        confidence: r.confidence,
        area_pct: r.coverage_pct,
        severity: r.severity,
        speed_ms: { preprocess: 1.8, inference: 8.4, postprocess: 1.4 },
        image_url: r.image_url || "/api/media/assets/reference.jpg",
        image_width: 1280,
        image_height: 720,
        bbox: r.bbox,
        detections: boxes,
        bboxes: boxes,
        severity_history: [],
      };
    });

    return NextResponse.json({
      source: "supabase_postgresql",
      anomalies,
      model: "SIRI-DL YOLOv11s (Supabase PostGIS)",
    });
  } catch (err) {
    return NextResponse.json(
      {
        source: "supabase_postgresql",
        anomalies: [],
        error: err instanceof Error ? err.message : "Supabase indisponível",
      },
      { status: 500 },
    );
  }
}
