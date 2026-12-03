/**
 * Server-only Supabase PostgREST client & repositories.
 * NEVER import this module from "use client" components.
 */

export interface DbRoadAnomaly {
  id: number;
  anomaly_code: string;
  anomaly_type: string;
  title: string | null;
  confidence: number;
  coverage_pct: number;
  estimated_area_cm2: number;
  profundidade_cm: number | null;
  sharpness_score: number;
  base_severity: "Baixa" | "Média" | "Crítica" | null;
  severity: "Baixa" | "Média" | "Crítica";
  proximity_boost: boolean;
  nearby_poi_name: string | null;
  nearby_poi_type: string | null;
  nearby_poi_distance_m: number | null;
  source: string;
  review_status: string;
  repair_status: "Pendente" | "Agendado" | "Em Reparação" | "Resolvido";
  description: string | null;
  street_name: string;
  parish: string;
  road_class: string;
  roadnumber: string | null;
  categoria: string | null;
  gestao: string;
  n_vias: string | null;
  sla_exempt: boolean;
  snap_distance_m: number;
  raw_lat: number | null;
  raw_lng: number | null;
  lat: number;
  lng: number;
  patrol_unit: string | null;
  patrol_kind: string | null;
  times_detected: number;
  frames_tracked: number;
  primary_asset_id: string | null;
  image_key: string | null;
  image_url: string | null;
  bbox: unknown;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

function getSupabaseServerConfig() {
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
  const secretKey = process.env.SUPABASE_SECRET_KEY || "";
  if (!url || !secretKey) {
    throw new Error("Configuração Supabase em falta no servidor (SUPABASE_URL / SUPABASE_SECRET_KEY).");
  }
  return { url, secretKey };
}

async function supabaseRest<T>(
  path: string,
  init: RequestInit & { prefer?: string } = {},
): Promise<T> {
  const { url, secretKey } = getSupabaseServerConfig();
  const headers = new Headers(init.headers);
  headers.set("apikey", secretKey);
  headers.set("Authorization", `Bearer ${secretKey}`);
  headers.set("Content-Type", "application/json");
  if (init.prefer) {
    headers.set("Prefer", init.prefer);
  }

  const res = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => res.statusText);
    throw new Error(`Supabase REST ${res.status}: ${detail}`);
  }

  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

interface DbAnomaliaViaRow {
  id: number;
  codigo_anomalia: string;
  tipo_anomalia: string;
  titulo: string | null;
  confianca: number;
  percentagem_cobertura: number;
  area_estimada_cm2: number;
  profundidade_cm: number | null;
  nitidez: number;
  gravidade_base: "Baixa" | "Média" | "Crítica" | null;
  gravidade: "Baixa" | "Média" | "Crítica";
  agravamento_proximidade: boolean;
  poi_proximo_nome: string | null;
  poi_proximo_tipo: string | null;
  poi_proximo_distancia_m: number | null;
  origem: string;
  estado_revisao: string;
  estado_reparacao: "Pendente" | "Agendado" | "Em Reparação" | "Resolvido";
  descricao: string | null;
  nome_via: string;
  freguesia: string;
  classe_via: string;
  numero_estrada: string | null;
  categoria: string | null;
  gestao: string;
  n_vias: string | null;
  isento_sla: boolean;
  distancia_ajuste_m: number;
  lat_bruta: number | null;
  lng_bruta: number | null;
  lat: number;
  lng: number;
  unidade_patrulha: string | null;
  tipo_patrulha: string | null;
  vezes_detetada: number;
  fotogramas_rastreados: number;
  recurso_principal_id: string | null;
  chave_imagem: string | null;
  url_imagem: string | null;
  caixa_delimitadora: unknown;
  eliminado_em: string | null;
  criado_em: string;
  atualizado_em: string;
}

function mapAnomaliaViaToRoadAnomaly(row: DbAnomaliaViaRow): DbRoadAnomaly {
  return {
    id: row.id,
    anomaly_code: row.codigo_anomalia,
    anomaly_type: row.tipo_anomalia,
    title: row.titulo,
    confidence: row.confianca,
    coverage_pct: row.percentagem_cobertura,
    estimated_area_cm2: row.area_estimada_cm2,
    profundidade_cm: row.profundidade_cm,
    sharpness_score: row.nitidez,
    base_severity: row.gravidade_base,
    severity: row.gravidade,
    proximity_boost: row.agravamento_proximidade,
    nearby_poi_name: row.poi_proximo_nome,
    nearby_poi_type: row.poi_proximo_tipo,
    nearby_poi_distance_m: row.poi_proximo_distancia_m,
    source: row.origem,
    review_status: row.estado_revisao,
    repair_status: row.estado_reparacao,
    description: row.descricao,
    street_name: row.nome_via,
    parish: row.freguesia,
    road_class: row.classe_via,
    roadnumber: row.numero_estrada,
    categoria: row.categoria,
    gestao: row.gestao,
    n_vias: row.n_vias,
    sla_exempt: row.isento_sla,
    snap_distance_m: row.distancia_ajuste_m,
    raw_lat: row.lat_bruta,
    raw_lng: row.lng_bruta,
    lat: row.lat,
    lng: row.lng,
    patrol_unit: row.unidade_patrulha,
    patrol_kind: row.tipo_patrulha,
    times_detected: row.vezes_detetada,
    frames_tracked: row.fotogramas_rastreados,
    primary_asset_id: row.recurso_principal_id,
    image_key: row.chave_imagem,
    image_url: row.url_imagem,
    bbox: row.caixa_delimitadora,
    deleted_at: row.eliminado_em,
    created_at: row.criado_em,
    updated_at: row.atualizado_em,
  };
}

export async function listRoadAnomalies(limit = 500): Promise<DbRoadAnomaly[]> {
  const rows = await supabaseRest<DbAnomaliaViaRow[]>(
    `anomalias_via?eliminado_em=is.null&order=criado_em.desc&limit=${limit}`,
    { method: "GET" },
  );
  return (rows ?? []).map(mapAnomaliaViaToRoadAnomaly);
}

export interface CreateRoadAnomalyInput {
  anomaly_code: string;
  anomaly_type: string;
  title?: string;
  confidence?: number;
  coverage_pct?: number;
  estimated_area_cm2?: number;
  profundidade_cm?: number | null;
  severity?: "Baixa" | "Média" | "Crítica";
  source?: string;
  repair_status?: "Pendente" | "Agendado" | "Em Reparação" | "Resolvido";
  description?: string | null;
  street_name: string;
  parish: string;
  road_class: string;
  roadnumber?: string | null;
  categoria?: string | null;
  gestao?: string;
  n_vias?: string | null;
  sla_exempt?: boolean;
  patrol_unit?: string;
  lat: number;
  lng: number;
  image_key?: string | null;
  image_url?: string | null;
  bbox?: unknown;
}

export async function createRoadAnomaly(input: CreateRoadAnomalyInput): Promise<DbRoadAnomaly> {
  const lat = Number(input.lat);
  const lng = Number(input.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    throw new Error("Coordenadas GPS inválidas.");
  }

  const payload = {
    codigo_anomalia: input.anomaly_code,
    tipo_anomalia: input.anomaly_type,
    titulo: input.title ?? `${input.anomaly_type} · ${input.street_name}`,
    confianca: input.confidence ?? 1.0,
    percentagem_cobertura: input.coverage_pct ?? 1.5,
    area_estimada_cm2: input.estimated_area_cm2 ?? 1500,
    profundidade_cm: input.profundidade_cm ?? null,
    gravidade: input.severity ?? "Média",
    origem: input.source ?? "manual_office",
    estado_revisao: "approved",
    estado_reparacao: input.repair_status ?? "Pendente",
    descricao: input.description ?? null,
    nome_via: input.street_name,
    freguesia: input.parish,
    classe_via: input.road_class,
    numero_estrada: input.roadnumber ?? null,
    categoria: input.categoria ?? null,
    gestao: input.gestao ?? "Câmara Municipal de Loulé",
    n_vias: input.n_vias ?? null,
    isento_sla: Boolean(input.sla_exempt ?? false),
    unidade_patrulha: input.patrol_unit ?? "Registo Manual (Obras Públicas)",
    lat,
    lng,
    chave_imagem: input.image_key ?? "assets/reference.jpg",
    url_imagem: input.image_url ?? "/api/media/assets/reference.jpg",
    caixa_delimitadora: input.bbox ?? { xPct: 35, yPct: 45, wPct: 30, hPct: 22, className: "manual" },
    geom: `SRID=4326;POINT(${lng} ${lat})`,
  };

  const rows = await supabaseRest<DbAnomaliaViaRow[]>("anomalias_via", {
    method: "POST",
    prefer: "return=representation",
    body: JSON.stringify(payload),
  });
  return mapAnomaliaViaToRoadAnomaly(rows[0]);
}

export async function updateRoadAnomalyStatus(
  anomalyCode: string,
  repairStatus: "Pendente" | "Agendado" | "Em Reparação" | "Resolvido",
): Promise<DbRoadAnomaly | null> {
  const rows = await supabaseRest<DbAnomaliaViaRow[]>(
    `anomalias_via?codigo_anomalia=eq.${encodeURIComponent(anomalyCode)}&eliminado_em=is.null`,
    {
      method: "PATCH",
      prefer: "return=representation",
      body: JSON.stringify({ estado_reparacao: repairStatus }),
    },
  );
  return rows?.[0] ? mapAnomaliaViaToRoadAnomaly(rows[0]) : null;
}

export async function bulkUpdateRoadAnomalyStatus(
  anomalyCodes: string[],
  repairStatus: "Pendente" | "Agendado" | "Em Reparação" | "Resolvido",
): Promise<DbRoadAnomaly[]> {
  if (anomalyCodes.length === 0) return [];
  const inFilter = anomalyCodes.map((c) => `"${c.replace(/"/g, "")}"`).join(",");
  const rows = await supabaseRest<DbAnomaliaViaRow[]>(
    `anomalias_via?codigo_anomalia=in.(${encodeURIComponent(inFilter)})&eliminado_em=is.null`,
    {
      method: "PATCH",
      prefer: "return=representation",
      body: JSON.stringify({ estado_reparacao: repairStatus }),
    },
  );
  return (rows ?? []).map(mapAnomaliaViaToRoadAnomaly);
}

export async function softDeleteRoadAnomaly(anomalyCode: string): Promise<boolean> {
  const rows = await supabaseRest<DbAnomaliaViaRow[]>(
    `anomalias_via?codigo_anomalia=eq.${encodeURIComponent(anomalyCode)}&eliminado_em=is.null`,
    {
      method: "PATCH",
      prefer: "return=representation",
      body: JSON.stringify({ eliminado_em: new Date().toISOString() }),
    },
  );
  return Array.isArray(rows) && rows.length > 0;
}

export interface PatrolRoutePoint {
  lat: number;
  lng: number;
  ts: string;
  speed_kmh?: number;
  accuracy_m?: number | null;
}

export interface DbPatrolRoute {
  id: number;
  route_code: string;
  device_id: string;
  iniciada_em: string;
  terminada_em: string | null;
  status: "active" | "completed";
  distance_m: number;
  anomalies_count: number;
  anomaly_codes: string[];
  points: PatrolRoutePoint[];
  created_at: string;
  updated_at: string;
}

function haversineDistanceM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

interface DbRotasPatrulhaRow {
  id: number;
  codigo_rota: string;
  dispositivo_id: string;
  iniciada_em: string;
  terminada_em: string | null;
  estado: "active" | "completed" | "em_curso" | "concluida";
  distancia_m: number;
  total_anomalias: number;
  codigos_anomalia: string[];
  pontos: PatrolRoutePoint[];
  criado_em: string;
  atualizado_em: string;
}

function mapRotasPatrulhaRow(row: DbRotasPatrulhaRow): DbPatrolRoute {
  return {
    id: row.id,
    route_code: row.codigo_rota,
    device_id: row.dispositivo_id,
    iniciada_em: row.iniciada_em,
    terminada_em: row.terminada_em,
    status: row.estado === "completed" || row.estado === "concluida" ? "completed" : "active",
    distance_m: row.distancia_m,
    anomalies_count: row.total_anomalias,
    anomaly_codes: row.codigos_anomalia ?? [],
    points: row.pontos ?? [],
    created_at: row.criado_em,
    updated_at: row.atualizado_em,
  };
}

export async function listPatrolRoutes(limit = 50): Promise<DbPatrolRoute[]> {
  const rows = await supabaseRest<DbRotasPatrulhaRow[]>(
    `rotas_patrulha?order=iniciada_em.desc&limit=${limit}`,
    { method: "GET" },
  );
  return (rows ?? []).map(mapRotasPatrulhaRow);
}

export interface UpsertPatrolRouteInput {
  route_code: string;
  device_id?: string;
  iniciada_em?: string;
  terminada_em?: string | null;
  status?: "active" | "completed";
  anomaly_codes?: string[];
  points?: PatrolRoutePoint[];
}

export async function upsertPatrolRoute(input: UpsertPatrolRouteInput): Promise<DbPatrolRoute> {
  const cleanPoints = (Array.isArray(input.points) ? input.points : []).filter(
    (p) =>
      Number.isFinite(Number(p.lat)) &&
      Number.isFinite(Number(p.lng)) &&
      Number(p.lat) >= -90 &&
      Number(p.lat) <= 90 &&
      Number(p.lng) >= -180 &&
      Number(p.lng) <= 180,
  );

  let distanceM = 0;
  for (let i = 1; i < cleanPoints.length; i += 1) {
    distanceM += haversineDistanceM(
      cleanPoints[i - 1].lat,
      cleanPoints[i - 1].lng,
      cleanPoints[i].lat,
      cleanPoints[i].lng,
    );
  }

  const lineCoords: string[] = [];
  for (const pt of cleanPoints) {
    const coord = `${Number(pt.lng).toFixed(6)} ${Number(pt.lat).toFixed(6)}`;
    if (lineCoords[lineCoords.length - 1] !== coord) {
      lineCoords.push(coord);
    }
  }
  const geom = lineCoords.length >= 2 ? `SRID=4326;LINESTRING(${lineCoords.join(", ")})` : null;

  const uniqueCodes = Array.from(
    new Set((input.anomaly_codes ?? []).map((c) => String(c).trim()).filter(Boolean)),
  );

  const payload = {
    codigo_rota: input.route_code,
    dispositivo_id: input.device_id ?? "s22u-fleet-01",
    iniciada_em: input.iniciada_em ?? new Date().toISOString(),
    terminada_em: input.terminada_em ?? null,
    estado: input.status ?? "active",
    distancia_m: Math.round(distanceM * 10) / 10,
    total_anomalias: uniqueCodes.length,
    codigos_anomalia: uniqueCodes,
    pontos: cleanPoints,
    geom,
    atualizado_em: new Date().toISOString(),
  };

  const rows = await supabaseRest<DbRotasPatrulhaRow[]>("rotas_patrulha?on_conflict=codigo_rota", {
    method: "POST",
    prefer: "resolution=merge-duplicates,return=representation",
    body: JSON.stringify(payload),
  });

  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error("Falha ao guardar percurso em Supabase.");
  }
  return mapRotasPatrulhaRow(rows[0]);
}
