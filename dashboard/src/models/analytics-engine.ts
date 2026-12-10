export type AnalyticsSeverity = "Baixa" | "Média" | "Crítica";
export type AnalyticsRepairStatus = "Pendente" | "Agendado" | "Em Reparação" | "Resolvido";
export type DateRangePreset = "7d" | "30d" | "90d" | "12m" | "all";
export type ForecastHorizon = "24h" | "7d" | "14d" | "30d" | "3m" | "6m" | "12m";
export type TimeGranularity = "day" | "week" | "month";

export interface AnalyticsAnomalyRecord {
  id: number;
  anomaly_code: string;
  anomaly_type: string;
  confidence: number;
  coverage_pct: number;
  severity: AnalyticsSeverity;
  proximity_boost: boolean;
  nearby_poi_name: string | null;
  nearby_poi_type: string | null;
  nearby_poi_distance_m: number | null;
  source: string;
  review_status: string;
  repair_status: AnalyticsRepairStatus;
  street_name: string;
  parish: string;
  road_class: string;
  gestao: string;
  lat: number;
  lng: number;
  patrol_unit: string | null;
  times_detected: number;
  created_at: string;
  updated_at: string;
}

export interface AnalyticsRouteRecord {
  route_code: string;
  distance_m: number;
  anomalies_count: number;
  iniciada_em: string;
  status?: string;
}

export interface AnalyticsFilters {
  range: DateRangePreset;
  parish: string;
  severity: string;
  roadClass: string;
  status: string;
}

export interface UnitCostConfig {
  lowEur: number;
  moderateEur: number;
  criticalEur: number;
  annualBudgetEur: number;
}

export const DEFAULT_UNIT_COSTS: UnitCostConfig = {
  lowEur: 140,
  moderateEur: 320,
  criticalEur: 680,
  annualBudgetEur: 120_000,
};

export interface KpiMetric {
  id: string;
  label: string;
  description: string;
  value: number;
  unit?: string;
  decimals?: number;
  deltaPct: number | null;
  trendPositiveIsGood: boolean;
  tooltip: string;
}

export interface TimeBucketPoint {
  key: string;
  label: string;
  reported: number;
  repaired: number;
  critical: number;
  backlogDelta: number;
  cumulativeBacklog: number;
  estimatedCostEur: number;
}

export interface ForecastPoint {
  label: string;
  actual: number | null;
  predicted: number | null;
  lower95: number | null;
  upper95: number | null;
  isForecast: boolean;
}

export interface ForecastResult {
  horizon: ForecastHorizon;
  method: "holt_damped_smoothing" | "baseline_rolling_avg";
  methodLabel: string;
  sampleSize: number;
  hasSufficientData: boolean;
  rmse: number;
  expectedNewPotholes: number;
  expectedCriticalPotholes: number;
  predictedExpenditureEur: number;
  limitations: string;
  series: ForecastPoint[];
  backlogSeries: ForecastPoint[];
  expenditureSeries: ForecastPoint[];
}

export interface ParishStats {
  parish: string;
  total: number;
  active: number;
  critical: number;
  repaired: number;
  recurring: number;
  repairRatePct: number;
  avgCoveragePct: number;
  estimatedCostEur: number;
  potholesPerKm: number | null;
}

export interface StreetStats {
  street: string;
  parish: string;
  roadClass: string;
  total: number;
  critical: number;
  recurring: number;
  repaired: number;
}

export interface TeamPerformanceStats {
  team: string;
  assigned: number;
  repaired: number;
  pending: number;
  repairRatePct: number;
  avgRepairDays: number | null;
}

export interface AnalyticsPayload {
  generatedAt: string;
  source: string;
  totalRawRecords: number;
  uniquePotholesCount: number;
  totalDetectionEvents: number;
  filterOptions: {
    parishes: string[];
    roadClasses: string[];
  };
  integrations: {
    hasWeatherData: boolean;
    hasTrafficData: boolean;
    hasRoadAgeData: boolean;
    hasAccidentData: boolean;
    hasAccountingLedger: boolean;
  };
  overview: {
    kpis: KpiMetric[];
    trendsDaily: TimeBucketPoint[];
    trendsWeekly: TimeBucketPoint[];
    trendsMonthly: TimeBucketPoint[];
    severityCounts: Record<AnalyticsSeverity, number>;
    statusCounts: Record<AnalyticsRepairStatus, number>;
    reviewCounts: { approved: number; pendingReview: number; rejected: number };
  };
  historical: {
    avgPerDay: number;
    growthRatePct: number | null;
    byWeekday: { label: string; count: number }[];
    recurringByParish: { label: string; recurring: number; single: number }[];
    daily: TimeBucketPoint[];
    weekly: TimeBucketPoint[];
    monthly: TimeBucketPoint[];
  };
  forecast: ForecastResult;
  geographic: {
    parishes: ParishStats[];
    topStreets: StreetStats[];
    totalPatrolledKm: number;
    overallDensityPerKm: number | null;
    hotspots: {
      id: number;
      code: string;
      street: string;
      parish: string;
      lat: number;
      lng: number;
      severity: AnalyticsSeverity;
      timesDetected: number;
      repairStatus: AnalyticsRepairStatus;
    }[];
  };
  severitySafety: {
    counts: Record<AnalyticsSeverity, number>;
    byParish: { parish: string; Baixa: number; Média: number; Crítica: number }[];
    sensitiveZoneHotspots: {
      code: string;
      street: string;
      parish: string;
      poiName: string;
      poiType: string;
      distanceM: number;
      severity: AnalyticsSeverity;
    }[];
  };
  maintenance: {
    totalRepairsCompleted: number;
    avgRepairDays: number | null;
    repairRatePct: number;
    unresolvedCount: number;
    backlog: number;
    backlogGrowthPct: number | null;
    targetSlaDays: number;
    withinSlaPct: number | null;
    teams: TeamPerformanceStats[];
    weeklyRepairs: TimeBucketPoint[];
  };
  financial: {
    unitCosts: UnitCostConfig;
    totalEstimatedExpenditureEur: number;
    completedRepairExpenditureEur: number;
    avgRepairCostEur: number | null;
    dailyExpenditureEur: number;
    weeklyExpenditureEur: number;
    monthlyExpenditureEur: number;
    annualExpenditureEur: number;
    backlogClearanceBudgetEur: number;
    remainingBudgetEur: number;
    budgetUsedPct: number;
    predictedMonthlyEur: number;
    predictedAnnualEur: number;
    byParish: { parish: string; completedEur: number; pendingEur: number }[];
    monthly: TimeBucketPoint[];
  };
  environmental: {
    byRoadClass: { roadClass: string; count: number; critical: number }[];
    bySeason: { season: string; count: number }[];
    confidenceVsCoverage: { x: number; y: number; label: string }[];
  };
  filteredRows: {
    id: number;
    code: string;
    street: string;
    parish: string;
    roadClass: string;
    severity: AnalyticsSeverity;
    status: AnalyticsRepairStatus;
    timesDetected: number;
    coveragePct: number;
    lat: number;
    lng: number;
    createdAt: string;
  }[];
}

const DAY_MS = 86_400_000;
const TARGET_SLA_DAYS = 7;

export function safeDiv(numerator: number, denominator: number): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) {
    return 0;
  }
  return numerator / denominator;
}

export function growthRatePct(current: number, previous: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous <= 0) {
    return null;
  }
  return ((current - previous) / previous) * 100;
}

export function repairRatePct(repaired: number, total: number): number {
  if (total <= 0) return 0;
  return (repaired / total) * 100;
}

export function potholeDensityPerKm(count: number, roadLengthKm: number): number | null {
  if (!Number.isFinite(roadLengthKm) || roadLengthKm <= 0) return null;
  return count / roadLengthKm;
}

export function backlogChange(newReports: number, completedRepairs: number): number {
  return newReports - completedRepairs;
}

export function averageRepairCost(totalExpenditure: number, completedRepairs: number): number | null {
  if (!Number.isFinite(completedRepairs) || completedRepairs <= 0) return null;
  return totalExpenditure / completedRepairs;
}

export function deduplicateAnomalies(rows: readonly AnalyticsAnomalyRecord[]): AnalyticsAnomalyRecord[] {
  const byKey = new Map<string, AnalyticsAnomalyRecord>();
  for (const row of rows) {
    const key = row.anomaly_code?.trim() || String(row.id);
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, row);
      continue;
    }
    const existingTs = Date.parse(existing.updated_at || existing.created_at) || 0;
    const nextTs = Date.parse(row.updated_at || row.created_at) || 0;
    if (nextTs >= existingTs) {
      byKey.set(key, {
        ...row,
        times_detected: Math.max(row.times_detected || 1, existing.times_detected || 1),
      });
    }
  }
  return Array.from(byKey.values());
}

export function rangeDays(preset: DateRangePreset): number | null {
  switch (preset) {
    case "7d":
      return 7;
    case "30d":
      return 30;
    case "90d":
      return 90;
    case "12m":
      return 365;
    case "all":
      return null;
  }
}

export function unitCostForSeverity(severity: AnalyticsSeverity, costs: UnitCostConfig): number {
  if (severity === "Crítica") return costs.criticalEur;
  if (severity === "Média") return costs.moderateEur;
  return costs.lowEur;
}

function isoDayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function isoWeekKey(d: Date): string {
  const copy = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = copy.getUTCDay() || 7;
  copy.setUTCDate(copy.getUTCDate() - day + 1);
  return copy.toISOString().slice(0, 10);
}

function isoMonthKey(d: Date): string {
  return d.toISOString().slice(0, 7);
}

function formatBucketLabel(key: string, granularity: TimeGranularity): string {
  if (granularity === "month") {
    const [y, m] = key.split("-");
    const months = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
    return `${months[Math.max(0, Number(m) - 1)] ?? m} ${y?.slice(2) ?? ""}`;
  }
  const dt = new Date(`${key}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return key;
  return dt.toLocaleDateString("pt-PT", { day: "2-digit", month: "short", timeZone: "UTC" });
}

export function aggregateTimeSeries(
  rows: readonly AnalyticsAnomalyRecord[],
  granularity: TimeGranularity,
  costs: UnitCostConfig = DEFAULT_UNIT_COSTS,
  nowMs = Date.now(),
  windowBuckets = granularity === "day" ? 30 : granularity === "week" ? 12 : 12,
): TimeBucketPoint[] {
  const now = new Date(nowMs);
  const bucketKeys: string[] = [];

  for (let i = windowBuckets - 1; i >= 0; i--) {
    if (granularity === "day") {
      const d = new Date(nowMs - i * DAY_MS);
      bucketKeys.push(isoDayKey(d));
    } else if (granularity === "week") {
      const d = new Date(nowMs - i * 7 * DAY_MS);
      const wk = isoWeekKey(d);
      if (!bucketKeys.includes(wk)) bucketKeys.push(wk);
    } else {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      bucketKeys.push(isoMonthKey(d));
    }
  }

  const keyFn =
    granularity === "day" ? isoDayKey : granularity === "week" ? isoWeekKey : isoMonthKey;

  const map = new Map<string, { reported: number; repaired: number; critical: number; costEur: number }>();
  for (const k of bucketKeys) {
    map.set(k, { reported: 0, repaired: 0, critical: 0, costEur: 0 });
  }

  for (const r of rows) {
    const created = new Date(r.created_at);
    if (!Number.isNaN(created.getTime())) {
      const ck = keyFn(created);
      const entry = map.get(ck);
      if (entry) {
        entry.reported += 1;
        if (r.severity === "Crítica") entry.critical += 1;
      }
    }
    if (r.repair_status === "Resolvido") {
      const repairedAt = new Date(r.updated_at || r.created_at);
      if (!Number.isNaN(repairedAt.getTime())) {
        const rk = keyFn(repairedAt);
        const entry = map.get(rk);
        if (entry) {
          entry.repaired += 1;
          entry.costEur += unitCostForSeverity(r.severity, costs);
        }
      }
    }
  }

  let cumulative = 0;
  return bucketKeys.map((key) => {
    const val = map.get(key)!;
    const delta = backlogChange(val.reported, val.repaired);
    cumulative = Math.max(0, cumulative + delta);
    return {
      key,
      label: formatBucketLabel(key, granularity),
      reported: val.reported,
      repaired: val.repaired,
      critical: val.critical,
      backlogDelta: delta,
      cumulativeBacklog: cumulative,
      estimatedCostEur: Math.round(val.costEur),
    };
  });
}

export function horizonToSteps(horizon: ForecastHorizon): {
  steps: number;
  granularity: TimeGranularity;
  stepLabels: string[];
} {
  switch (horizon) {
    case "24h":
      return { steps: 1, granularity: "day", stepLabels: ["Próx. 24h"] };
    case "7d":
      return {
        steps: 7,
        granularity: "day",
        stepLabels: Array.from({ length: 7 }, (_, i) => `+${i + 1}d`),
      };
    case "14d":
      return {
        steps: 14,
        granularity: "day",
        stepLabels: Array.from({ length: 14 }, (_, i) => `+${i + 1}d`),
      };
    case "30d":
      return {
        steps: 30,
        granularity: "day",
        stepLabels: Array.from({ length: 30 }, (_, i) => `+${i + 1}d`),
      };
    case "3m":
      return {
        steps: 3,
        granularity: "month",
        stepLabels: ["Mês +1", "Mês +2", "Mês +3"],
      };
    case "6m":
      return {
        steps: 6,
        granularity: "month",
        stepLabels: Array.from({ length: 6 }, (_, i) => `Mês +${i + 1}`),
      };
    case "12m":
      return {
        steps: 12,
        granularity: "month",
        stepLabels: Array.from({ length: 12 }, (_, i) => `Mês +${i + 1}`),
      };
  }
}

/**
 * Reproducible Holt's damped linear exponential smoothing with automatic
 * rolling-average baseline fallback when fewer than 4 non-zero buckets exist.
 */
export function forecastSeries(
  historicalValues: readonly number[],
  steps: number,
  alpha = 0.35,
  beta = 0.15,
  phi = 0.9,
): {
  method: "holt_damped_smoothing" | "baseline_rolling_avg";
  fitted: number[];
  predictions: number[];
  lower95: number[];
  upper95: number[];
  rmse: number;
} {
  const n = historicalValues.length;
  const nonZeroCount = historicalValues.filter((v) => v > 0).length;

  if (n === 0) {
    return {
      method: "baseline_rolling_avg",
      fitted: [],
      predictions: Array(steps).fill(0),
      lower95: Array(steps).fill(0),
      upper95: Array(steps).fill(0),
      rmse: 0,
    };
  }

  if (nonZeroCount < 4 || n < 4) {
    const window = historicalValues.slice(-Math.min(7, n));
    const avg = window.reduce((s, v) => s + v, 0) / window.length;
    const variance =
      window.reduce((s, v) => s + (v - avg) ** 2, 0) / Math.max(1, window.length - 1);
    const sd = Math.sqrt(variance);
    const predictions = Array.from({ length: steps }, () => Math.max(0, Number(avg.toFixed(2))));
    const lower95 = Array.from({ length: steps }, (_, h) =>
      Math.max(0, Number((avg - 1.96 * sd * Math.sqrt(h + 1)).toFixed(2))),
    );
    const upper95 = Array.from({ length: steps }, (_, h) =>
      Math.max(0, Number((avg + 1.96 * sd * Math.sqrt(h + 1)).toFixed(2))),
    );
    return {
      method: "baseline_rolling_avg",
      fitted: historicalValues.map(() => Number(avg.toFixed(2))),
      predictions,
      lower95,
      upper95,
      rmse: Number(sd.toFixed(2)),
    };
  }

  let level = historicalValues[0];
  let trend = historicalValues[1] - historicalValues[0];
  const fitted: number[] = [level];
  const residuals: number[] = [];

  for (let t = 1; t < n; t++) {
    const forecastT = Math.max(0, level + phi * trend);
    fitted.push(Number(forecastT.toFixed(2)));
    const actual = historicalValues[t];
    residuals.push(actual - forecastT);
    const nextLevel = alpha * actual + (1 - alpha) * (level + phi * trend);
    const nextTrend = beta * (nextLevel - level) + (1 - beta) * phi * trend;
    level = nextLevel;
    trend = nextTrend;
  }

  const rmse = Math.sqrt(
    residuals.reduce((s, r) => s + r * r, 0) / Math.max(1, residuals.length),
  );

  const predictions: number[] = [];
  const lower95: number[] = [];
  const upper95: number[] = [];

  let phiSum = 0;
  for (let h = 1; h <= steps; h++) {
    phiSum += Math.pow(phi, h);
    const pred = Math.max(0, level + phiSum * trend);
    const margin = 1.96 * rmse * Math.sqrt(h);
    predictions.push(Number(pred.toFixed(2)));
    lower95.push(Math.max(0, Number((pred - margin).toFixed(2))));
    upper95.push(Math.max(0, Number((pred + margin).toFixed(2))));
  }

  return {
    method: "holt_damped_smoothing",
    fitted,
    predictions,
    lower95,
    upper95,
    rmse: Number(rmse.toFixed(2)),
  };
}

export function buildAnalyticsPayload(
  rawRows: readonly AnalyticsAnomalyRecord[],
  routes: readonly AnalyticsRouteRecord[],
  filters: AnalyticsFilters,
  horizon: ForecastHorizon = "30d",
  unitCosts: UnitCostConfig = DEFAULT_UNIT_COSTS,
  source = "supabase_postgresql",
  nowMs = Date.now(),
): AnalyticsPayload {
  const uniqueAll = deduplicateAnomalies(rawRows);
  const parishesSet = new Set<string>();
  const roadClassSet = new Set<string>();
  for (const r of uniqueAll) {
    if (r.parish) parishesSet.add(r.parish);
    if (r.road_class) roadClassSet.add(r.road_class);
  }

  const daysLimit = rangeDays(filters.range);
  const cutoffMs = daysLimit !== null ? nowMs - daysLimit * DAY_MS : null;
  const prevCutoffMs = daysLimit !== null ? nowMs - 2 * daysLimit * DAY_MS : null;

  const matchesNonDateFilters = (r: AnalyticsAnomalyRecord) => {
    if (filters.parish !== "all" && r.parish !== filters.parish) return false;
    if (filters.severity !== "all" && r.severity !== filters.severity) return false;
    if (filters.roadClass !== "all" && r.road_class !== filters.roadClass) return false;
    if (filters.status !== "all" && r.repair_status !== filters.status) return false;
    return true;
  };

  const scoped = uniqueAll.filter(matchesNonDateFilters);
  const filtered = scoped.filter((r) => {
    if (cutoffMs === null) return true;
    const t = Date.parse(r.created_at);
    return Number.isFinite(t) && t >= cutoffMs && t <= nowMs;
  });

  const previousPeriod =
    cutoffMs !== null && prevCutoffMs !== null
      ? scoped.filter((r) => {
          const t = Date.parse(r.created_at);
          return Number.isFinite(t) && t >= prevCutoffMs && t < cutoffMs;
        })
      : [];

  // Overview counts
  const activeRows = filtered.filter((r) => r.repair_status !== "Resolvido");
  const criticalRows = activeRows.filter((r) => r.severity === "Crítica");
  const repairedRows = filtered.filter((r) => r.repair_status === "Resolvido");

  const startOfTodayMs = new Date(new Date(nowMs).toISOString().slice(0, 10) + "T00:00:00Z").getTime();
  const startOfYesterdayMs = startOfTodayMs - DAY_MS;

  const reportedToday = scoped.filter((r) => Date.parse(r.created_at) >= startOfTodayMs).length;
  const reportedYesterday = scoped.filter((r) => {
    const t = Date.parse(r.created_at);
    return t >= startOfYesterdayMs && t < startOfTodayMs;
  }).length;

  const reported7d = scoped.filter((r) => Date.parse(r.created_at) >= nowMs - 7 * DAY_MS).length;
  const reportedPrev7d = scoped.filter((r) => {
    const t = Date.parse(r.created_at);
    return t >= nowMs - 14 * DAY_MS && t < nowMs - 7 * DAY_MS;
  }).length;

  const repairedThisWeek = scoped.filter(
    (r) => r.repair_status === "Resolvido" && Date.parse(r.updated_at || r.created_at) >= nowMs - 7 * DAY_MS,
  ).length;
  const repairedPrevWeek = scoped.filter((r) => {
    if (r.repair_status !== "Resolvido") return false;
    const t = Date.parse(r.updated_at || r.created_at);
    return t >= nowMs - 14 * DAY_MS && t < nowMs - 7 * DAY_MS;
  }).length;

  const effectiveDays =
    daysLimit ??
    Math.max(
      1,
      Math.ceil(
        (nowMs -
          Math.min(
            ...filtered.map((r) => Date.parse(r.created_at) || nowMs),
            nowMs - DAY_MS,
          )) /
          DAY_MS,
      ),
    );

  const avgPerDay = safeDiv(filtered.length, effectiveDays);
  const prevAvgPerDay =
    daysLimit !== null ? safeDiv(previousPeriod.length, daysLimit) : 0;

  const repairDurationsDays = repairedRows
    .map((r) => {
      const c = Date.parse(r.created_at);
      const u = Date.parse(r.updated_at || r.created_at);
      if (!Number.isFinite(c) || !Number.isFinite(u)) return null;
      return Math.max(0.5, (u - c) / DAY_MS);
    })
    .filter((v): v is number => v !== null);

  const avgRepairDays =
    repairDurationsDays.length > 0
      ? repairDurationsDays.reduce((s, v) => s + v, 0) / repairDurationsDays.length
      : null;

  const withinSlaCount = repairDurationsDays.filter((d) => d <= TARGET_SLA_DAYS).length;
  const withinSlaPct =
    repairDurationsDays.length > 0 ? (withinSlaCount / repairDurationsDays.length) * 100 : null;

  const prevActive = previousPeriod.filter((r) => r.repair_status !== "Resolvido").length;
  const prevCritical = previousPeriod.filter(
    (r) => r.repair_status !== "Resolvido" && r.severity === "Crítica",
  ).length;

  const kpis: KpiMetric[] = [
    {
      id: "total-active",
      label: "Buracos Ativos",
      description: "Ocorrências por resolver",
      value: activeRows.length,
      deltaPct: daysLimit !== null ? growthRatePct(activeRows.length, prevActive) : null,
      trendPositiveIsGood: false,
      tooltip: "Total de buracos únicos ativos (Pendente, Agendado ou Em Reparação) no período selecionado.",
    },
    {
      id: "reported-today",
      label: "Reportados Hoje",
      description: "Novas deteções hoje",
      value: reportedToday,
      deltaPct: growthRatePct(reportedToday, reportedYesterday),
      trendPositiveIsGood: false,
      tooltip: "Novos buracos únicos registados desde as 00:00 UTC de hoje, face a ontem.",
    },
    {
      id: "reported-7d",
      label: "Últimos 7 Dias",
      description: "Novas ocorrências (7d)",
      value: reported7d,
      deltaPct: growthRatePct(reported7d, reportedPrev7d),
      trendPositiveIsGood: false,
      tooltip: "Total de buracos únicos reportados nos últimos 7 dias comparado com os 7 dias anteriores.",
    },
    {
      id: "repaired-week",
      label: "Reparados (Semana)",
      description: "Concluídos nos últimos 7d",
      value: repairedThisWeek,
      deltaPct: growthRatePct(repairedThisWeek, repairedPrevWeek),
      trendPositiveIsGood: true,
      tooltip: "Buracos marcados como Resolvido nos últimos 7 dias, face à semana anterior.",
    },
    {
      id: "critical",
      label: "Críticos Ativos",
      description: "Prioridade máxima",
      value: criticalRows.length,
      deltaPct: daysLimit !== null ? growthRatePct(criticalRows.length, prevCritical) : null,
      trendPositiveIsGood: false,
      tooltip: "Buracos ativos de gravidade Crítica que requerem despacho prioritário.",
    },
    {
      id: "unresolved",
      label: "Por Resolver",
      description: "Pendentes + Agendados",
      value: activeRows.length,
      deltaPct: daysLimit !== null ? growthRatePct(activeRows.length, prevActive) : null,
      trendPositiveIsGood: false,
      tooltip: "Soma de ocorrências em estado Pendente, Agendado ou Em Reparação.",
    },
    {
      id: "avg-day",
      label: "Média Diária",
      description: `Em ${effectiveDays} dias`,
      value: Number(avgPerDay.toFixed(2)),
      decimals: 2,
      unit: "/dia",
      deltaPct: daysLimit !== null ? growthRatePct(avgPerDay, prevAvgPerDay) : null,
      trendPositiveIsGood: false,
      tooltip: "Média diária calculada por total de registos únicos dividido pelo número de dias do intervalo.",
    },
    {
      id: "avg-repair-time",
      label: "Tempo Médio Reparação",
      description: "Criação até resolução",
      value: avgRepairDays !== null ? Number(avgRepairDays.toFixed(1)) : 0,
      decimals: 1,
      unit: avgRepairDays !== null ? "dias" : "sem dados",
      deltaPct: null,
      trendPositiveIsGood: false,
      tooltip: "Duração média entre a data de deteção e a data de resolução nos registos concluídos.",
    },
  ];

  const severityCounts: Record<AnalyticsSeverity, number> = { Baixa: 0, Média: 0, Crítica: 0 };
  const statusCounts: Record<AnalyticsRepairStatus, number> = {
    Pendente: 0,
    Agendado: 0,
    "Em Reparação": 0,
    Resolvido: 0,
  };
  const reviewCounts = { approved: 0, pendingReview: 0, rejected: 0 };

  for (const r of filtered) {
    if (r.severity in severityCounts) severityCounts[r.severity] += 1;
    if (r.repair_status in statusCounts) statusCounts[r.repair_status] += 1;
    if (r.review_status === "approved") reviewCounts.approved += 1;
    else if (r.review_status === "rejected") reviewCounts.rejected += 1;
    else reviewCounts.pendingReview += 1;
  }

  const trendsDaily = aggregateTimeSeries(filtered, "day", unitCosts, nowMs, 30);
  const trendsWeekly = aggregateTimeSeries(filtered, "week", unitCosts, nowMs, 12);
  const trendsMonthly = aggregateTimeSeries(filtered, "month", unitCosts, nowMs, 12);

  // Weekday breakdown (Seg..Dom)
  const weekdayNames = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const weekdayOrder = [1, 2, 3, 4, 5, 6, 0];
  const weekdayTotals = new Array(7).fill(0);
  for (const r of filtered) {
    const dt = new Date(r.created_at);
    if (!Number.isNaN(dt.getTime())) {
      weekdayTotals[dt.getUTCDay()] += 1;
    }
  }
  const byWeekday = weekdayOrder.map((idx) => ({
    label: weekdayNames[idx],
    count: weekdayTotals[idx],
  }));

  // Parish aggregations
  const totalPatrolledKm = routes.reduce((s, rt) => s + (rt.distance_m || 0) / 1000, 0);
  const parishMap = new Map<string, AnalyticsAnomalyRecord[]>();
  for (const r of filtered) {
    const p = r.parish || "Loulé";
    const list = parishMap.get(p) ?? [];
    list.push(r);
    parishMap.set(p, list);
  }

  const parishes: ParishStats[] = Array.from(parishMap.entries())
    .map(([parish, list]) => {
      const total = list.length;
      const repaired = list.filter((x) => x.repair_status === "Resolvido").length;
      const active = total - repaired;
      const critical = list.filter((x) => x.severity === "Crítica").length;
      const recurring = list.filter((x) => (x.times_detected || 1) > 1).length;
      const avgCov = safeDiv(
        list.reduce((s, x) => s + (x.coverage_pct || 0), 0),
        total,
      );
      const estCost = list.reduce((s, x) => s + unitCostForSeverity(x.severity, unitCosts), 0);
      return {
        parish,
        total,
        active,
        critical,
        repaired,
        recurring,
        repairRatePct: Number(repairRatePct(repaired, total).toFixed(1)),
        avgCoveragePct: Number(avgCov.toFixed(2)),
        estimatedCostEur: Math.round(estCost),
        potholesPerKm:
          totalPatrolledKm > 0
            ? Number((total / Math.max(1, totalPatrolledKm / Math.max(1, parishMap.size))).toFixed(2))
            : null,
      };
    })
    .sort((a, b) => b.total - a.total || b.critical - a.critical);

  const recurringByParish = parishes.slice(0, 8).map((p) => ({
    label: p.parish,
    recurring: p.recurring,
    single: Math.max(0, p.total - p.recurring),
  }));

  // Streets
  const streetMap = new Map<string, { parish: string; roadClass: string; rows: AnalyticsAnomalyRecord[] }>();
  for (const r of filtered) {
    const st = r.street_name || "Via Municipal";
    const cur = streetMap.get(st) ?? { parish: r.parish || "Loulé", roadClass: r.road_class || "Rua Local", rows: [] };
    cur.rows.push(r);
    streetMap.set(st, cur);
  }
  const topStreets: StreetStats[] = Array.from(streetMap.entries())
    .map(([street, info]) => ({
      street,
      parish: info.parish,
      roadClass: info.roadClass,
      total: info.rows.length,
      critical: info.rows.filter((x) => x.severity === "Crítica").length,
      recurring: info.rows.filter((x) => (x.times_detected || 1) > 1).length,
      repaired: info.rows.filter((x) => x.repair_status === "Resolvido").length,
    }))
    .sort((a, b) => b.total - a.total || b.critical - a.critical)
    .slice(0, 12);

  // Forecasting
  const { steps, granularity, stepLabels } = horizonToSteps(horizon);
  const baseSeries =
    granularity === "day"
      ? aggregateTimeSeries(scoped, "day", unitCosts, nowMs, 30)
      : aggregateTimeSeries(scoped, "month", unitCosts, nowMs, 12);

  const histReported = baseSeries.map((b) => b.reported);
  const histRepaired = baseSeries.map((b) => b.repaired);
  const reportFc = forecastSeries(histReported, steps);
  const repairFc = forecastSeries(histRepaired, steps);

  const criticalShare = safeDiv(
    scoped.filter((r) => r.severity === "Crítica").length,
    Math.max(1, scoped.length),
  );
  const avgUnitCost =
    scoped.length > 0
      ? scoped.reduce((s, r) => s + unitCostForSeverity(r.severity, unitCosts), 0) / scoped.length
      : unitCosts.moderateEur;

  const series: ForecastPoint[] = [
    ...baseSeries.map((b) => ({
      label: b.label,
      actual: b.reported,
      predicted: null,
      lower95: null,
      upper95: null,
      isForecast: false,
    })),
    ...stepLabels.map((lbl, idx) => ({
      label: lbl,
      actual: null,
      predicted: reportFc.predictions[idx],
      lower95: reportFc.lower95[idx],
      upper95: reportFc.upper95[idx],
      isForecast: true,
    })),
  ];

  let runningBacklog = activeRows.length;
  const backlogSeries: ForecastPoint[] = [
    ...baseSeries.map((b) => ({
      label: b.label,
      actual: b.cumulativeBacklog,
      predicted: null,
      lower95: null,
      upper95: null,
      isForecast: false,
    })),
    ...stepLabels.map((lbl, idx) => {
      runningBacklog = Math.max(
        0,
        runningBacklog + (reportFc.predictions[idx] - repairFc.predictions[idx]),
      );
      return {
        label: lbl,
        actual: null,
        predicted: Number(runningBacklog.toFixed(1)),
        lower95: null,
        upper95: null,
        isForecast: true,
      };
    }),
  ];

  const expenditureSeries: ForecastPoint[] = [
    ...baseSeries.map((b) => ({
      label: b.label,
      actual: Math.round(b.reported * avgUnitCost),
      predicted: null,
      lower95: null,
      upper95: null,
      isForecast: false,
    })),
    ...stepLabels.map((lbl, idx) => ({
      label: lbl,
      actual: null,
      predicted: Math.round(reportFc.predictions[idx] * avgUnitCost),
      lower95: Math.round(reportFc.lower95[idx] * avgUnitCost),
      upper95: Math.round(reportFc.upper95[idx] * avgUnitCost),
      isForecast: true,
    })),
  ];

  const expectedNewPotholes = Math.round(reportFc.predictions.reduce((s, v) => s + v, 0));
  const expectedCriticalPotholes = Math.round(expectedNewPotholes * criticalShare);
  const predictedExpenditureEur = Math.round(expectedNewPotholes * avgUnitCost);

  // Teams
  const teamMap = new Map<string, AnalyticsAnomalyRecord[]>();
  for (const r of filtered) {
    const tm = r.patrol_unit || "Equipa Municipal";
    const list = teamMap.get(tm) ?? [];
    list.push(r);
    teamMap.set(tm, list);
  }
  const teams: TeamPerformanceStats[] = Array.from(teamMap.entries())
    .map(([team, list]) => {
      const rep = list.filter((x) => x.repair_status === "Resolvido");
      const durs = rep
        .map((x) => (Date.parse(x.updated_at || x.created_at) - Date.parse(x.created_at)) / DAY_MS)
        .filter((d) => Number.isFinite(d) && d >= 0);
      return {
        team,
        assigned: list.length,
        repaired: rep.length,
        pending: list.length - rep.length,
        repairRatePct: Number(repairRatePct(rep.length, list.length).toFixed(1)),
        avgRepairDays:
          durs.length > 0 ? Number((durs.reduce((s, v) => s + v, 0) / durs.length).toFixed(1)) : null,
      };
    })
    .sort((a, b) => b.assigned - a.assigned);

  // Financial
  const completedRepairExpenditureEur = repairedRows.reduce(
    (s, r) => s + unitCostForSeverity(r.severity, unitCosts),
    0,
  );
  const totalEstimatedExpenditureEur = filtered.reduce(
    (s, r) => s + unitCostForSeverity(r.severity, unitCosts),
    0,
  );
  const backlogClearanceBudgetEur = activeRows.reduce(
    (s, r) => s + unitCostForSeverity(r.severity, unitCosts),
    0,
  );
  const monthlyFc = forecastSeries(
    aggregateTimeSeries(scoped, "month", unitCosts, nowMs, 12).map((b) => b.reported),
    12,
  );
  const predictedMonthlyEur = Math.round((monthlyFc.predictions[0] ?? 0) * avgUnitCost);
  const predictedAnnualEur = Math.round(
    monthlyFc.predictions.reduce((s, v) => s + v, 0) * avgUnitCost,
  );

  const financialByParish = parishes.slice(0, 8).map((p) => {
    const rowsInParish = filtered.filter((r) => (r.parish || "Loulé") === p.parish);
    const completedEur = rowsInParish
      .filter((r) => r.repair_status === "Resolvido")
      .reduce((s, r) => s + unitCostForSeverity(r.severity, unitCosts), 0);
    const pendingEur = rowsInParish
      .filter((r) => r.repair_status !== "Resolvido")
      .reduce((s, r) => s + unitCostForSeverity(r.severity, unitCosts), 0);
    return { parish: p.parish, completedEur, pendingEur };
  });

  // Environmental (legitimate road_class + seasonal timestamps only)
  const rcMap = new Map<string, { count: number; critical: number }>();
  for (const r of filtered) {
    const rc = r.road_class || "Rua Local";
    const cur = rcMap.get(rc) ?? { count: 0, critical: 0 };
    cur.count += 1;
    if (r.severity === "Crítica") cur.critical += 1;
    rcMap.set(rc, cur);
  }
  const byRoadClass = Array.from(rcMap.entries())
    .map(([roadClass, v]) => ({ roadClass, ...v }))
    .sort((a, b) => b.count - a.count);

  const seasonBuckets: Record<string, number> = {
    Inverno: 0,
    Primavera: 0,
    Verão: 0,
    Outono: 0,
  };
  for (const r of filtered) {
    const m = new Date(r.created_at).getUTCMonth() + 1;
    if (m === 12 || m <= 2) seasonBuckets.Inverno += 1;
    else if (m <= 5) seasonBuckets.Primavera += 1;
    else if (m <= 8) seasonBuckets.Verão += 1;
    else seasonBuckets.Outono += 1;
  }

  return {
    generatedAt: new Date(nowMs).toISOString(),
    source,
    totalRawRecords: rawRows.length,
    uniquePotholesCount: uniqueAll.length,
    totalDetectionEvents: filtered.reduce((s, r) => s + Math.max(1, r.times_detected || 1), 0),
    filterOptions: {
      parishes: Array.from(parishesSet).sort((a, b) => a.localeCompare(b, "pt")),
      roadClasses: Array.from(roadClassSet).sort((a, b) => a.localeCompare(b, "pt")),
    },
    integrations: {
      hasWeatherData: false,
      hasTrafficData: false,
      hasRoadAgeData: false,
      hasAccidentData: false,
      hasAccountingLedger: false,
    },
    overview: {
      kpis,
      trendsDaily,
      trendsWeekly,
      trendsMonthly,
      severityCounts,
      statusCounts,
      reviewCounts,
    },
    historical: {
      avgPerDay: Number(avgPerDay.toFixed(2)),
      growthRatePct: daysLimit !== null ? growthRatePct(filtered.length, previousPeriod.length) : null,
      byWeekday,
      recurringByParish,
      daily: trendsDaily,
      weekly: trendsWeekly,
      monthly: trendsMonthly,
    },
    forecast: {
      horizon,
      method: reportFc.method,
      methodLabel:
        reportFc.method === "holt_damped_smoothing"
          ? "Suavização Exponencial Amortecida (Holt)"
          : "Projeção Base por Média Móvel",
      sampleSize: baseSeries.filter((b) => b.reported > 0).length,
      hasSufficientData: reportFc.method === "holt_damped_smoothing",
      rmse: reportFc.rmse,
      expectedNewPotholes,
      expectedCriticalPotholes,
      predictedExpenditureEur,
      limitations:
        reportFc.method === "holt_damped_smoothing"
          ? "Baseado apenas no histórico de ocorrências únicas; não inclui variáveis meteorológicas ou de tráfego."
          : "Amostra histórica reduzida (< 4 períodos ativos); a usar projeção base por média móvel em vez de modelo sazonal.",
      series,
      backlogSeries,
      expenditureSeries,
    },
    geographic: {
      parishes,
      topStreets,
      totalPatrolledKm: Number(totalPatrolledKm.toFixed(2)),
      overallDensityPerKm: potholeDensityPerKm(filtered.length, totalPatrolledKm),
      hotspots: filtered
        .slice()
        .sort((a, b) => (b.times_detected || 1) - (a.times_detected || 1))
        .slice(0, 80)
        .map((r) => ({
          id: r.id,
          code: r.anomaly_code,
          street: r.street_name,
          parish: r.parish,
          lat: r.lat,
          lng: r.lng,
          severity: r.severity,
          timesDetected: r.times_detected || 1,
          repairStatus: r.repair_status,
        })),
    },
    severitySafety: {
      counts: severityCounts,
      byParish: parishes.slice(0, 8).map((p) => {
        const rowsInParish = filtered.filter((r) => (r.parish || "Loulé") === p.parish);
        return {
          parish: p.parish,
          Baixa: rowsInParish.filter((r) => r.severity === "Baixa").length,
          Média: rowsInParish.filter((r) => r.severity === "Média").length,
          Crítica: rowsInParish.filter((r) => r.severity === "Crítica").length,
        };
      }),
      sensitiveZoneHotspots: filtered
        .filter((r) => r.nearby_poi_name)
        .slice(0, 15)
        .map((r) => ({
          code: r.anomaly_code,
          street: r.street_name,
          parish: r.parish,
          poiName: r.nearby_poi_name!,
          poiType: r.nearby_poi_type || "Zona Sensível",
          distanceM: Math.round(r.nearby_poi_distance_m ?? 0),
          severity: r.severity,
        })),
    },
    maintenance: {
      totalRepairsCompleted: repairedRows.length,
      avgRepairDays: avgRepairDays !== null ? Number(avgRepairDays.toFixed(1)) : null,
      repairRatePct: Number(repairRatePct(repairedRows.length, filtered.length).toFixed(1)),
      unresolvedCount: activeRows.length,
      backlog: activeRows.length,
      backlogGrowthPct:
        daysLimit !== null
          ? growthRatePct(
              backlogChange(filtered.length, repairedRows.length),
              Math.max(1, prevActive),
            )
          : null,
      targetSlaDays: TARGET_SLA_DAYS,
      withinSlaPct: withinSlaPct !== null ? Number(withinSlaPct.toFixed(1)) : null,
      teams,
      weeklyRepairs: trendsWeekly,
    },
    financial: {
      unitCosts,
      totalEstimatedExpenditureEur: Math.round(totalEstimatedExpenditureEur),
      completedRepairExpenditureEur: Math.round(completedRepairExpenditureEur),
      avgRepairCostEur: averageRepairCost(completedRepairExpenditureEur, repairedRows.length),
      dailyExpenditureEur: Math.round(safeDiv(completedRepairExpenditureEur, effectiveDays)),
      weeklyExpenditureEur: Math.round(safeDiv(completedRepairExpenditureEur, Math.max(1, effectiveDays / 7))),
      monthlyExpenditureEur: Math.round(safeDiv(completedRepairExpenditureEur, Math.max(1, effectiveDays / 30))),
      annualExpenditureEur: Math.round(safeDiv(completedRepairExpenditureEur, Math.max(1, effectiveDays / 365))),
      backlogClearanceBudgetEur: Math.round(backlogClearanceBudgetEur),
      remainingBudgetEur: Math.max(0, Math.round(unitCosts.annualBudgetEur - completedRepairExpenditureEur)),
      budgetUsedPct: Number(
        Math.min(100, safeDiv(completedRepairExpenditureEur, unitCosts.annualBudgetEur) * 100).toFixed(1),
      ),
      predictedMonthlyEur,
      predictedAnnualEur,
      byParish: financialByParish,
      monthly: trendsMonthly,
    },
    environmental: {
      byRoadClass,
      bySeason: Object.entries(seasonBuckets).map(([season, count]) => ({ season, count })),
      confidenceVsCoverage: filtered.slice(0, 100).map((r) => ({
        x: Number((r.confidence * 100).toFixed(1)),
        y: Number(r.coverage_pct.toFixed(2)),
        label: `${r.anomaly_code} · ${r.street_name}`,
      })),
    },
    filteredRows: filtered.map((r) => ({
      id: r.id,
      code: r.anomaly_code,
      street: r.street_name,
      parish: r.parish,
      roadClass: r.road_class,
      severity: r.severity,
      status: r.repair_status,
      timesDetected: r.times_detected || 1,
      coveragePct: r.coverage_pct,
      lat: r.lat,
      lng: r.lng,
      createdAt: r.created_at,
    })),
  };
}
