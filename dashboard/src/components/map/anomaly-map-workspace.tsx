"use client";

import React from "react";
import dynamic from "next/dynamic";
import { AlertTriangle, Clock, Flame, MapPin, Minimize2, RotateCcw, Route, SlidersHorizontal, Smartphone } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  EMPTY_ANOMALY_FILTERS,
  activeFilterCount,
  anomalyFiltersSummary,
  assessSector,
  inSelection,
  matchesAnomalyFilters,
  selectionBounds,
  type AnomalyFilterGroup,
  type AnomalyFilters,
  type AnomalyPoint,
  type RepairStatus,
  type RoadAnomaly,
  type SectorAudit,
  type SectorSelection,
  type TriageTarget,
  withSelectedAnomalyRef,
} from "@/models/road-anomalies";
import {
  findNearestRoadAtPoint,
  matchIssuesForRoadName,
  type RoadInspection,
  type RoadSummary,
} from "@/models/road-analytics";
import {
  aggregateThermalZones,
  type ThermalCellData,
  type ThermalMetric,
} from "@/models/thermal-heatmap";
import { LOULE_PARISH_NAMES, normalizeLouleParish } from "@/models/loule-parishes-geojson";
import { AnomalyDetail } from "./anomaly-detail";
import { AnomalyFiltersDialog, type LocationPreset } from "./anomaly-filters-dialog";
import { AnomalyList } from "./anomaly-list";
import { AnomalyMap, type MapPatrolRoute, type RoadMarkerPin } from "./anomaly-map";
import { ParishScorecard } from "./parish-scorecard";
import {
  InspectorPanel,
  type InspectorPanelTab,
  inspectorPanelCover,
  useInspectorPanelWidth,
} from "./inspector-panel";
import type { MapCover } from "./map-view";
import { RoadExplorer } from "./road-explorer";
import { SeverityOverview } from "./severity-overview";
import { ThermalHeatmapCard } from "./thermal-heatmap-card";
import type { ThermalHeatmapLayerProps } from "./thermal-heatmap-layer";

const ThermalHeatmapLayer = dynamic<ThermalHeatmapLayerProps>(
  () => import("./thermal-heatmap-layer").then((mod) => mod.ThermalHeatmapLayer),
  { ssr: false },
);

export type WorkspaceMode = "pins" | "heatmap" | "routes";

function getRouteFreshness(startedAt: string): { color: string; label: string } {
  const ageMs = Date.now() - Date.parse(startedAt);
  const ageHours = Number.isFinite(ageMs) ? Math.max(0, ageMs) / 3_600_000 : 999;
  if (ageHours < 1) return { color: "#10b981", label: "Agora (< 1h)" };
  if (ageHours < 6) return { color: "#0ea5e9", label: "Hoje (< 6h)" };
  if (ageHours < 24) return { color: "#f59e0b", label: "Últimas 24h" };
  return { color: "#8b5cf6", label: "Anterior (> 24h)" };
}

export interface AnomalyMapWorkspaceProps {
  initialAnomalies: RoadAnomaly[];
  repairedPool?: RoadAnomaly[];
  initialAudit: SectorAudit;
  initialAnomalyId?: number | null;
  onOpenAnomalyChange?: (anomaly: RoadAnomaly | null) => void;
  onSaveAudit?: (audit: SectorAudit) => Promise<void> | void;
}

const DEFAULT_CENTER: [number, number] = [37.1375, -8.0231];

const toAnomalyPoint = (row: RoadAnomaly): AnomalyPoint => ({
  id: row.id,
  latitude: row.latitude,
  longitude: row.longitude,
  severity_index: Math.round(row.area_pct * 100),
  area_pct: row.area_pct,
  confidence: row.confidence,
  anomaly_type: row.anomaly_type,
  road_class: row.road_class,
  repair_status: row.repair_status,
  patrol_kind: row.patrol_kind,
  patrol_passes: row.patrol_passes,
  detection_count: row.detection_count,
  first_seen_at: row.first_seen_at,
  patrol_unit: row.patrol_unit,
  locality: row.locality,
  city: row.city,
  street: row.street,
  severity_history: Array.isArray(row.severity_history) ? row.severity_history : [],
});

export const AnomalyMapWorkspace: React.FC<AnomalyMapWorkspaceProps> = ({
  initialAnomalies,
  repairedPool = [],
  initialAudit,
  initialAnomalyId = null,
  onOpenAnomalyChange,
}) => {
  const [anomalies, setAnomalies] = React.useState<RoadAnomaly[]>(initialAnomalies);
  const [loadingDetections, setLoadingDetections] = React.useState(initialAnomalies.length === 0);
  const [statusOverrides, setStatusOverrides] = React.useState<Map<number, RepairStatus>>(() => new Map());
  const [selection, setSelection] = React.useState<SectorSelection>(initialAudit.selection);
  const [filters, setFilters] = React.useState<AnomalyFilters>(
    initialAudit.filters ?? EMPTY_ANOMALY_FILTERS,
  );
  const [locationPreset, setLocationPreset] = React.useState<LocationPreset | null>(null);
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const [focusGroup, setFocusGroup] = React.useState<AnomalyFilterGroup | null>(null);
  const [freguesiaFilter, setFreguesiaFilter] = React.useState<string>("all");
  const [gestaoFilter, setGestaoFilter] = React.useState<string>("all");
  const [showParishScorecard, setShowParishScorecard] = React.useState<boolean>(false);
  const [patrolRoutes, setPatrolRoutes] = React.useState<
    {
      id?: number;
      route_code: string;
      device_id?: string;
      iniciada_em: string;
      terminada_em: string | null;
      status?: string;
      distance_m: number;
      anomalies_count: number;
      anomaly_codes: string[];
      points: { lat: number; lng: number }[];
    }[]
  >([]);
  const [selectedRouteCode, setSelectedRouteCode] = React.useState<string>("all");

  const [workspaceMode, setWorkspaceMode] = React.useState<WorkspaceMode>("pins");
  const [panelOpen, setPanelOpen] = React.useState(true);
  const [panelTab, setPanelTab] = React.useState<InspectorPanelTab>("overview");
  const [panelWidth, setPanelWidth] = useInspectorPanelWidth();
  const [footCover, setFootCover] = React.useState(0);
  const [isMapFullscreen, setIsMapFullscreen] = React.useState(false);
  const mapContainerRef = React.useRef<HTMLDivElement | null>(null);

  const [hoveredId, setHoveredId] = React.useState<number | null>(null);
  const [pickedAnomalyId, setPickedAnomalyId] = React.useState<number | null>(initialAnomalyId);
  const [excludedIds, setExcludedIds] = React.useState<Set<number>>(
    () => new Set(initialAudit.anomalies?.excluded ?? []),
  );
  const [focusTarget, setFocusTarget] = React.useState<TriageTarget | null>(initialAudit.target);
  const [fitRevision, setFitRevision] = React.useState(0);

  // Thermal heatmap controls
  const [thermalMetric, setThermalMetric] = React.useState<ThermalMetric>("anomaly_count");
  const [thermalRadiusPx, setThermalRadiusPx] = React.useState(44);
  const [thermalIntensity, setThermalIntensity] = React.useState(0.88);
  const [hoveredCellIndex, setHoveredCellIndex] = React.useState<string | null>(null);
  const [selectedCell, setSelectedCell] = React.useState<ThermalCellData | null>(null);

  // Road click diagnostics
  const [roadInspection, setRoadInspection] = React.useState<RoadInspection | null>(null);
  const roadAbortRef = React.useRef<AbortController | null>(null);

  const toggleMapFullscreen = React.useCallback(async () => {
    const el = mapContainerRef.current;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsMapFullscreen(false);
        return;
      }
      if (el && document.fullscreenEnabled && typeof el.requestFullscreen === "function") {
        await el.requestFullscreen();
        setIsMapFullscreen(true);
        return;
      }
    } catch {
      // Fallback to CSS fullscreen when native Fullscreen API is unavailable (e.g. iOS Safari)
    }
    setIsMapFullscreen((prev) => !prev);
  }, []);

  React.useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsMapFullscreen(false);
      } else if (document.fullscreenElement === mapContainerRef.current) {
        setIsMapFullscreen(true);
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // Keyboard shortcuts: "]" toggles the right inspector panel; "f" toggles fullscreen map; "Escape" exits fallback fullscreen.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isMapFullscreen && !document.fullscreenElement) {
        setIsMapFullscreen(false);
        return;
      }
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (e.key === "]" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        setPanelOpen((v) => !v);
      } else if ((e.key === "f" || e.key === "F") && !e.metaKey && !e.ctrlKey && !e.altKey && !filtersOpen) {
        e.preventDefault();
        void toggleMapFullscreen();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filtersOpen, isMapFullscreen, toggleMapFullscreen]);

  // Fetch recorded /captura patrol routes and read ?route= query param
  React.useEffect(() => {
    let active = true;
    let hasRouteParam = false;
    try {
      const params = new URLSearchParams(window.location.search);
      const qRoute = params.get("route");
      if (qRoute) {
        hasRouteParam = true;
        setSelectedRouteCode(qRoute);
        setWorkspaceMode("routes");
      }
    } catch {
      // ignore
    }
    if (
      typeof window !== "undefined" &&
      window.innerWidth < 768 &&
      !initialAnomalyId &&
      !hasRouteParam
    ) {
      setPanelOpen(false);
    }
    fetch("/api/routes")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !Array.isArray(data?.routes)) return;
        setPatrolRoutes(data.routes);
      })
      .catch(() => {
        // non-blocking
      });
    return () => {
      active = false;
    };
  }, []);

  // Fetch detections from Supabase /api/detections
  React.useEffect(() => {
    let active = true;
    fetch("/api/detections")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { anomalies?: RoadAnomaly[] } | null) => {
        if (!active || !Array.isArray(data?.anomalies)) return;
        setAnomalies(data.anomalies);
      })
      .catch(() => {
        // Keep current state if offline
      })
      .finally(() => {
        if (active) setLoadingDetections(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Merge user-updated repair status overrides cleanly
  const effectiveAnomalies = React.useMemo(() => {
    if (statusOverrides.size === 0) return anomalies;
    return anomalies.map((row) => {
      const override = statusOverrides.get(row.id);
      return override ? { ...row, repair_status: override } : row;
    });
  }, [anomalies, statusOverrides]);

  const pointsPool = React.useMemo(
    () => effectiveAnomalies.map(toAnomalyPoint),
    [effectiveAnomalies],
  );

  const parishOptions = React.useMemo(() => {
    const set = new Set<string>(LOULE_PARISH_NAMES);
    for (const row of effectiveAnomalies) {
      const p = normalizeLouleParish(row.locality?.trim() || row.city?.trim());
      if (p) set.add(p);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "pt"));
  }, [effectiveAnomalies]);

  const mappedRoutes = React.useMemo<MapPatrolRoute[]>(
    () =>
      patrolRoutes.map((r) => {
        const freshness = getRouteFreshness(r.iniciada_em);
        return {
          ...r,
          points: (r.points ?? []).map((p) => [p.lat, p.lng] as [number, number]),
          color: freshness.color,
          freshnessLabel: freshness.label,
        };
      }),
    [patrolRoutes],
  );

  const selectedRoute = React.useMemo(
    () =>
      selectedRouteCode === "all"
        ? null
        : mappedRoutes.find((r) => r.route_code === selectedRouteCode) ?? null,
    [mappedRoutes, selectedRouteCode],
  );

  const visibleMapRoutes = React.useMemo<MapPatrolRoute[]>(() => {
    if (selectedRoute) return [selectedRoute];
    if (workspaceMode === "routes") return mappedRoutes;
    return [];
  }, [selectedRoute, workspaceMode, mappedRoutes]);

  // Filtered rows inside current geographic selection + parish & jurisdiction & route filters
  const filteredAnomalies = React.useMemo(
    () =>
      effectiveAnomalies.filter((row) => {
        const pt = toAnomalyPoint(row);
        if (!inSelection(pt, selection) || !matchesAnomalyFilters(pt, filters)) {
          return false;
        }
        if (selectedRoute) {
          const codes = selectedRoute.anomaly_codes ?? [];
          const matchedByCode =
            codes.includes(row.reference) || codes.includes(String(row.id));
          if (!matchedByCode) {
            const startMs = Date.parse(selectedRoute.iniciada_em) - 5000;
            const endMs =
              (selectedRoute.terminada_em ? Date.parse(selectedRoute.terminada_em) : Date.now()) + 10000;
            const rowMs = Date.parse(row.first_seen_at);
            const inTimeWindow =
              Number.isFinite(rowMs) && rowMs >= startMs && rowMs <= endMs;
            if (!inTimeWindow) return false;
          }
        }
        if (freguesiaFilter !== "all") {
          const rowParish = normalizeLouleParish(row.locality?.trim() || row.city?.trim() || "Loulé");
          if (rowParish !== normalizeLouleParish(freguesiaFilter)) return false;
        }
        if (gestaoFilter !== "all") {
          const rc = (row.road_class || "").toUpperCase();
          const rowGestao =
            rc.includes("EN125") || rc.includes("EN 125") || rc.includes("EN270") || rc.includes("EN396")
              ? "ip"
              : rc.includes("A22")
                ? "concessao"
                : "cml";
          if (rowGestao !== gestaoFilter) return false;
        }
        return true;
      }),
    [effectiveAnomalies, selection, filters, selectedRoute, freguesiaFilter, gestaoFilter],
  );

  const effectiveRepairedPool = React.useMemo(
    () =>
      repairedPool.length > 0
        ? repairedPool
        : effectiveAnomalies.filter((r) => r.repair_status === "repaired"),
    [repairedPool, effectiveAnomalies],
  );

  const assessment = React.useMemo(
    () => assessSector(filteredAnomalies, effectiveRepairedPool, excludedIds),
    [filteredAnomalies, effectiveRepairedPool, excludedIds],
  );

  const visiblePoints = React.useMemo(
    () => assessment.rows.map(toAnomalyPoint),
    [assessment.rows],
  );

  const thermalSummary = React.useMemo(
    () => aggregateThermalZones(visiblePoints, 8),
    [visiblePoints],
  );

  const pickedRow = React.useMemo(
    () =>
      pickedAnomalyId === null
        ? null
        : assessment.rows.find((r) => r.id === pickedAnomalyId) ??
          assessment.excluded.find((r) => r.id === pickedAnomalyId) ??
          null,
    [pickedAnomalyId, assessment.rows, assessment.excluded],
  );

  // Sync URL hash for deep-linking selected anomaly
  const openAnomaly = React.useCallback(
    (id: number) => {
      setPickedAnomalyId(id);
      setPanelOpen(true);
      const found = effectiveAnomalies.find((a) => a.id === id) ?? null;
      onOpenAnomalyChange?.(found);
      if (typeof window !== "undefined") {
        const nextHash = withSelectedAnomalyRef(window.location.hash, found?.reference ?? null);
        window.history.replaceState(null, "", nextHash ? `#${nextHash}` : window.location.pathname + window.location.search);
      }
    },
    [effectiveAnomalies, onOpenAnomalyChange],
  );

  const closePickedAnomaly = React.useCallback(() => {
    setPickedAnomalyId(null);
    onOpenAnomalyChange?.(null);
    if (typeof window !== "undefined") {
      const nextHash = withSelectedAnomalyRef(window.location.hash, null);
      window.history.replaceState(null, "", nextHash ? `#${nextHash}` : window.location.pathname + window.location.search);
    }
  }, [onOpenAnomalyChange]);

  const toggleExcluded = React.useCallback((id: number) => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const setAllExcluded = React.useCallback(
    (exclude: boolean) => {
      if (exclude) {
        setExcludedIds(new Set(filteredAnomalies.map((r) => r.id)));
      } else {
        setExcludedIds(new Set());
      }
    },
    [filteredAnomalies],
  );

  const handleUpdateStatus = React.useCallback(
    (id: number, status: RepairStatus) => {
      setStatusOverrides((prev) => {
        const next = new Map(prev);
        next.set(id, status);
        return next;
      });
      const target = effectiveAnomalies.find((a) => a.id === id);
      const statusToPt: Record<RepairStatus, string> = {
        pending: "Pendente",
        scheduled: "Agendado",
        in_progress: "Em Reparação",
        repaired: "Resolvido",
      };
      if (target?.reference) {
        void fetch(`/api/anomalies/${encodeURIComponent(target.reference)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ estado: statusToPt[status] }),
        });
      }
    },
    [effectiveAnomalies],
  );

  // Road click -> nearest road or Nominatim reverse geocode -> open RoadExplorer tab
  const handleRoadClick = React.useCallback(
    (lat: number, lng: number) => {
      roadAbortRef.current?.abort();
      const controller = new AbortController();
      roadAbortRef.current = controller;

      const nearby = findNearestRoadAtPoint(lat, lng, assessment.rows, 95);
      setRoadInspection({
        lat,
        lng,
        roadName: nearby ? nearby.roadName : "A identificar via municipal…",
        locality: nearby?.locality,
        loading: true,
        fromReverseGeocode: false,
        issues: nearby?.issues ?? [],
      });
      setPanelOpen(true);
      setPanelTab("roads");
      if (pickedAnomalyId !== null) setPickedAnomalyId(null);

      fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=17&addressdetails=1`,
        {
          signal: controller.signal,
          headers: { "Accept-Language": "pt-PT,pt;q=0.9" },
        },
      )
        .then((res) => (res.ok ? res.json() : null))
        .then((geo: { address?: Record<string, string>; name?: string } | null) => {
          if (controller.signal.aborted) return;
          const addr = geo?.address ?? {};
          const resolvedRoad =
            addr.road ||
            addr.pedestrian ||
            addr.residential ||
            addr.highway ||
            geo?.name ||
            nearby?.roadName ||
            `Via local (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
          const resolvedLocality = addr.city || addr.town || addr.village || addr.suburb || nearby?.locality;
          const matched = matchIssuesForRoadName(resolvedRoad, assessment.rows);
          const issues = matched.length > 0 ? matched : (nearby?.issues ?? []);

          setRoadInspection({
            lat,
            lng,
            roadName: resolvedRoad,
            locality: resolvedLocality,
            loading: false,
            fromReverseGeocode: true,
            issues,
          });
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          setRoadInspection((prev) =>
            prev
              ? {
                  ...prev,
                  roadName: nearby ? nearby.roadName : `Via em ${lat.toFixed(4)}, ${lng.toFixed(4)}`,
                  loading: false,
                }
              : null,
          );
        });
    },
    [assessment.rows, pickedAnomalyId],
  );

  const handleSelectRoadSummary = React.useCallback((road: RoadSummary) => {
    setRoadInspection({
      lat: road.centroid[0],
      lng: road.centroid[1],
      roadName: road.name,
      locality: road.locality,
      loading: false,
      fromReverseGeocode: false,
      issues: road.rows,
    });
    setSelection((prev) => prev);
    setPanelOpen(true);
    setPanelTab("roads");
  }, []);

  const handleOpenFilters = React.useCallback((group?: AnomalyFilterGroup) => {
    setFocusGroup(group ?? null);
    setFiltersOpen(true);
  }, []);

  const handleApplyFilters = React.useCallback(
    (nextFilters: AnomalyFilters, nextLocation: LocationPreset | null) => {
      setFilters(nextFilters);
      setLocationPreset(nextLocation);
      if (nextLocation) {
        setSelection({
          kind: "circle",
          lat: nextLocation.latitude,
          lng: nextLocation.longitude,
          radiusM: 2200,
        });
        setFitRevision((n) => n + 1);
      } else if (selection.kind === "circle" && selection.radiusM < 20_000) {
        setSelection(initialAudit.selection);
        setFitRevision((n) => n + 1);
      }
      setFiltersOpen(false);
    },
    [initialAudit.selection, selection],
  );

  const handleWidenRadius = React.useCallback((nextRadiusM: number) => {
    setSelection((prev) =>
      prev.kind === "circle" ? { ...prev, radiusM: nextRadiusM } : prev,
    );
    setFitRevision((n) => n + 1);
  }, []);

  // Close the filters dialog with Escape
  React.useEffect(() => {
    if (!filtersOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFiltersOpen(false);
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [filtersOpen]);

  const filterCount = activeFilterCount(filters);
  const hasAnyQuickFilter =
    freguesiaFilter !== "all" ||
    gestaoFilter !== "all" ||
    selectedRouteCode !== "all" ||
    filterCount > 0;

  const resetAllFilters = React.useCallback(() => {
    setFreguesiaFilter("all");
    setGestaoFilter("all");
    setSelectedRouteCode("all");
    setFilters(EMPTY_ANOMALY_FILTERS);
  }, []);
  const filtersSummaryText = anomalyFiltersSummary(filters);
  const areaDisplayLabel =
    locationPreset?.label ?? initialAudit.place ?? "Concelho de Loulé";

  const centerPoint = React.useMemo<[number, number]>(() => {
    const b = selectionBounds(selection);
    const lat = (b.south + b.north) / 2;
    const lng = (b.west + b.east) / 2;
    return Number.isFinite(lat) && Number.isFinite(lng) ? [lat, lng] : DEFAULT_CENTER;
  }, [selection]);

  const mapCover = React.useMemo<MapCover>(
    () =>
      isMapFullscreen
        ? { top: 16, left: 16, right: 16, bottom: 24 }
        : {
            top: 72,
            left: 16,
            right: panelOpen ? inspectorPanelCover(panelWidth) : 16,
            bottom: Math.max(24, footCover + 12),
          },
    [isMapFullscreen, panelOpen, panelWidth, footCover],
  );

  const roadMarkerPin = React.useMemo<RoadMarkerPin | null>(() => {
    if (!roadInspection) return null;
    return {
      lat: roadInspection.lat,
      lng: roadInspection.lng,
      name: roadInspection.roadName,
      count: roadInspection.issues.length,
    };
  }, [roadInspection]);

  const panelSummary =
    workspaceMode === "heatmap"
      ? `Mapa Térmico · ${assessment.rows.length} anomalias`
      : `${areaDisplayLabel} · ${assessment.rows.length} anomalias`;

  const modeOptions = [
    {
      value: "pins",
      label: "Pinos em Direto",
      shortLabel: "Pinos",
      icon: <MapPin className="size-3.5" />,
    },
    {
      value: "heatmap",
      label: "Mapa Térmico",
      shortLabel: "Térmico",
      icon: <Flame className="size-3.5" />,
    },
    {
      value: "routes",
      label: "Rotas de Captura",
      shortLabel: "Rotas",
      icon: <Route className="size-3.5" />,
    },
  ] as const;

  const handleModeChange = (mode: string) => {
    const next = mode as WorkspaceMode;
    setWorkspaceMode(next);
    setPanelOpen(true);
    if (next === "heatmap" && panelTab !== "overview") {
      setPanelTab("overview");
    }
  };

  const renderFilterControls = (mobile: boolean) => (
    <>
      <select
        aria-label="Filtrar por Freguesia"
        value={freguesiaFilter}
        onChange={(e) => setFreguesiaFilter(e.target.value)}
        className={cn(
          "h-8 cursor-pointer rounded-xl border border-border/70 bg-background px-2 text-xs font-medium text-foreground transition-colors hover:border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
          mobile ? "min-w-[130px] shrink-0" : "min-w-0 flex-1 max-w-[165px]",
        )}
      >
        <option value="all">Freguesia: Todas</option>
        {parishOptions.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </select>

      <select
        aria-label="Filtrar por Gestão / Competência"
        value={gestaoFilter}
        onChange={(e) => setGestaoFilter(e.target.value)}
        className={cn(
          "h-8 cursor-pointer rounded-xl border border-border/70 bg-background px-2 text-xs font-medium text-foreground transition-colors hover:border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
          mobile ? "min-w-[125px] shrink-0" : "min-w-0 flex-1 max-w-[160px]",
        )}
      >
        <option value="all">Gestão: Todas</option>
        <option value="cml">CML — Municipal</option>
        <option value="ip">Infraestruturas de Portugal</option>
        <option value="concessao">Concessão</option>
      </select>

      <select
        aria-label="Mapear Rota de Captura"
        value={selectedRouteCode}
        onChange={(e) => setSelectedRouteCode(e.target.value)}
        className={cn(
          "h-8 cursor-pointer rounded-xl border border-border/70 bg-background px-2 text-xs font-medium text-foreground transition-colors hover:border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
          mobile ? "min-w-[135px] shrink-0" : "min-w-0 flex-1 max-w-[175px]",
        )}
      >
        <option value="all">
          {patrolRoutes.length > 0 ? `Rota: Todas (${patrolRoutes.length})` : "Rota: Sem registos"}
        </option>
        {patrolRoutes.map((r, idx) => {
          const dt = new Date(r.iniciada_em).toLocaleString("pt-PT", {
            day: "2-digit",
            month: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
          });
          const km = (r.distance_m / 1000).toFixed(2);
          const routeKey = r.route_code ? `${r.route_code}-${idx}` : `route-${r.id ?? idx}`;
          return (
            <option key={routeKey} value={r.route_code ?? ""}>
              {dt} · {km} km ({r.anomalies_count})
            </option>
          );
        })}
      </select>

      <Button
        type="button"
        variant={showParishScorecard ? "secondary" : "ghost"}
        size="sm"
        onClick={() => setShowParishScorecard((prev) => !prev)}
        className="h-8 shrink-0 gap-1.5 rounded-xl px-2.5 text-xs font-medium whitespace-nowrap"
        title="Mostrar ou ocultar o Índice por Freguesia"
      >
        <MapPin className="size-3.5" />
        <span>
          {mobile ? (
            "Índice"
          ) : (
            <>
              <span className="@[760px]:hidden">Índice</span>
              <span className="hidden @[760px]:inline">Índice por Freguesia</span>
            </>
          )}
        </span>
      </Button>

      <Button
        type="button"
        variant={filterCount > 0 ? "default" : "ghost"}
        size="sm"
        onClick={() => handleOpenFilters()}
        className={cn(
          "h-8 shrink-0 gap-1.5 rounded-xl px-3 text-xs font-medium whitespace-nowrap",
          filterCount === 0 && "text-foreground hover:bg-muted",
        )}
      >
        <SlidersHorizontal className="size-3.5" />
        <span>Filtros</span>
        {filterCount > 0 && (
          <Badge variant="secondary" size="xs" className="ml-0.5 font-mono tabular-nums">
            {filterCount}
          </Badge>
        )}
      </Button>

      {hasAnyQuickFilter && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={resetAllFilters}
          title="Limpar todos os filtros ativos"
          className="h-8 shrink-0 gap-1 rounded-xl px-2 text-xs font-medium text-muted-foreground hover:text-foreground whitespace-nowrap"
        >
          <RotateCcw className="size-3.5" />
          <span className="hidden @[860px]:inline">Limpar</span>
        </Button>
      )}
    </>
  );

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-background">
      {/* Docked Workspace Control Topbar (stops at the right sidebar boundary on desktop) */}
      <header
        style={{ "--panel-cover": panelOpen ? `${panelWidth}px` : "0px" } as React.CSSProperties}
        className="@container z-10 flex shrink-0 flex-col gap-2 border-b border-border/80 bg-card/95 px-3 py-2 backdrop-blur-md sm:px-4 md:mr-[var(--panel-cover)] @[980px]:flex-row @[980px]:items-center @[980px]:justify-between @[980px]:gap-3"
      >
        {/* Mode slider (full-width on compact laptops, auto-width on wide desktops) */}
        <SegmentedControl
          value={workspaceMode}
          className="w-full @[980px]:w-auto @[980px]:shrink-0"
          onChange={handleModeChange}
          options={modeOptions}
        />

        {/* Filters & toggles */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 md:hidden">
          {renderFilterControls(true)}
        </div>
        <div className="hidden min-w-0 items-center gap-1.5 md:flex @[980px]:flex-1 @[980px]:justify-end">
          {renderFilterControls(false)}
        </div>
      </header>

      <div
        ref={mapContainerRef}
        className={cn(
          "relative min-h-0 flex-1 overflow-hidden bg-background",
          isMapFullscreen && "fixed inset-0 z-[70] h-dvh w-screen",
        )}
      >
        {/* Full-bleed Geospatial Map */}
      <AnomalyMap
        center={centerPoint}
        zoom={12}
        cover={mapCover}
        selection={selection}
        points={visiblePoints}
        rows={assessment.rows}
        hoveredId={hoveredId}
        onHover={setHoveredId}
        onSelectPoint={(lat, lng) => handleRoadClick(lat, lng)}
        onOpenAnomaly={openAnomaly}
        showPins={workspaceMode === "pins" || workspaceMode === "routes"}
        fitRevision={fitRevision}
        roadPin={roadMarkerPin}
        onRoadClick={handleRoadClick}
        heatmapSummary={thermalSummary}
        selectedParish={freguesiaFilter}
        routes={visibleMapRoutes}
        selectedRouteCode={selectedRouteCode}
        isFullscreen={isMapFullscreen}
        onToggleFullscreen={() => void toggleMapFullscreen()}
        onSelectRoute={(code) => {
          setWorkspaceMode("routes");
          setSelectedRouteCode(code);
          setPickedAnomalyId(null);
          setPanelOpen(true);
        }}
      >
        {workspaceMode === "heatmap" && (
          <ThermalHeatmapLayer
            summary={thermalSummary}
            points={visiblePoints}
            metric={thermalMetric}
            radiusPx={thermalRadiusPx}
            intensity={thermalIntensity}
            hoveredCellIndex={hoveredCellIndex}
            onHoverCell={setHoveredCellIndex}
            selectedCellIndex={selectedCell?.h3Index ?? null}
            onSelectCell={(cell) => {
              setSelectedCell(cell);
              setPanelOpen(true);
            }}
            onClearCell={() => setSelectedCell(null)}
          />
        )}
      </AnomalyMap>

      {/* Top-Left Floating Route Freshness Legend + Parish PCI Scorecard */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 z-10 flex flex-col items-start gap-2 sm:top-4 sm:left-4 sm:right-auto sm:gap-2.5">

        {workspaceMode === "routes" && (
          <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl border border-border/80 bg-card/95 px-3 py-1.5 text-[11px] shadow-md backdrop-blur-md">
            <span className="font-semibold text-foreground">Frescura das rotas:</span>
            <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-full bg-emerald-500" /> &lt;1h</span>
            <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-full bg-sky-500" /> &lt;6h</span>
            <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-full bg-amber-500" /> &lt;24h</span>
            <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-full bg-violet-500" /> &gt;24h</span>
          </div>
        )}

        {showParishScorecard && (
          <ParishScorecard
            rows={assessment.rows}
            selectedParish={freguesiaFilter}
            onSelectParish={setFreguesiaFilter}
          />
        )}
      </div>

      {isMapFullscreen && (
        <div className="pointer-events-auto absolute top-3 right-3 z-[600] sm:top-4 sm:right-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void toggleMapFullscreen()}
            title="Sair do ecrã inteiro  Esc"
            className="h-9 gap-1.5 rounded-xl border border-border bg-card/95 px-3 text-xs font-medium text-foreground shadow-lg backdrop-blur-md hover:bg-muted"
          >
            <Minimize2 className="size-3.5 text-primary" />
            <span>Sair do ecrã inteiro</span>
          </Button>
        </div>
      )}
      </div>

      {/* Uniform Right-Side Inspector Panel (occupies the full right side on desktop) */}
      <InspectorPanel
        open={panelOpen}
        onOpenChange={setPanelOpen}
        tab={panelTab}
        onTab={setPanelTab}
        count={assessment.rows.length + assessment.excluded.length}
        summary={panelSummary}
        width={panelWidth}
        onWidth={setPanelWidth}
        onFootCover={setFootCover}
        pillTop={96}
        overviewLabel={
          workspaceMode === "heatmap"
            ? "Mapa Térmico"
            : workspaceMode === "routes"
              ? "Rotas"
              : "Resumo"
        }
        pick={
          pickedRow
            ? {
                title: `#${pickedRow.reference} · ${pickedRow.street}`,
                onClose: closePickedAnomaly,
                body: (
                  <AnomalyDetail
                    row={pickedRow}
                    assessment={assessment}
                    included={!excludedIds.has(pickedRow.id)}
                    onToggleIncluded={() => toggleExcluded(pickedRow.id)}
                    onBack={closePickedAnomaly}
                    onOpenAnomaly={openAnomaly}
                    onUpdateStatus={handleUpdateStatus}
                  />
                ),
              }
            : selectedRoute
              ? {
                  title: `Rota ${selectedRoute.route_code}`,
                  onClose: () => setSelectedRouteCode("all"),
                  body: (
                    <div className="space-y-4 p-4 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/30 p-3">
                        <div className="flex items-center gap-2">
                          <span
                            className="size-3 rounded-full"
                            style={{ backgroundColor: selectedRoute.color }}
                          />
                          <span className="font-semibold text-foreground">
                            {selectedRoute.freshnessLabel}
                          </span>
                        </div>
                        <Badge variant="outline">
                          {selectedRoute.status === "completed" ? "Concluída" : "Em curso"}
                        </Badge>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="rounded-xl border bg-card p-3">
                          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            <Smartphone className="size-3.5" />
                            Dispositivo
                          </div>
                          <div className="mt-1 font-mono font-semibold text-foreground">
                            {selectedRoute.device_id || "s22u-fleet-01"}
                          </div>
                        </div>
                        <div className="rounded-xl border bg-card p-3">
                          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            <Route className="size-3.5" />
                            Distância / Pontos
                          </div>
                          <div className="mt-1 font-semibold text-foreground">
                            {(selectedRoute.distance_m / 1000).toFixed(2)} km · {selectedRoute.points.length} pts
                          </div>
                        </div>
                      </div>

                      <div className="rounded-xl border bg-card p-3 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                          <Clock className="size-3.5" />
                          Registo da Captura
                        </div>
                        <div className="text-foreground">
                          <span className="text-muted-foreground">Início:</span>{" "}
                          {new Date(selectedRoute.iniciada_em).toLocaleString("pt-PT")}
                        </div>
                        {selectedRoute.terminada_em && (
                          <div className="text-foreground">
                            <span className="text-muted-foreground">Fim:</span>{" "}
                            {new Date(selectedRoute.terminada_em).toLocaleString("pt-PT")}
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5 font-semibold text-foreground">
                            <AlertTriangle className="size-3.5 text-amber-500" />
                            Anomalias Encontradas ({filteredAnomalies.length})
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedRouteCode("all")}
                            className="h-7 px-2 text-[11px]"
                          >
                            Ver Todas as Rotas
                          </Button>
                        </div>

                        {filteredAnomalies.length === 0 ? (
                          <p className="rounded-xl border border-dashed p-3 text-muted-foreground">
                            Nenhuma anomalia registada neste percurso.
                            {(selectedRoute.anomaly_codes?.length ?? 0) > 0 && (
                              <span className="mt-1 block font-mono text-[11px]">
                                Refs: {selectedRoute.anomaly_codes.join(", ")}
                              </span>
                            )}
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {filteredAnomalies.map((row) => (
                              <button
                                key={row.id}
                                type="button"
                                onClick={() => openAnomaly(row.id)}
                                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2 text-left transition-colors hover:bg-muted/60"
                              >
                                <div className="min-w-0">
                                  <div className="truncate font-semibold text-foreground">
                                    #{row.reference} · {row.street}
                                  </div>
                                  <div className="text-[11px] text-muted-foreground">
                                    {row.locality || "Loulé"}
                                  </div>
                                </div>
                                <Badge variant="outline" className="shrink-0 text-[10px]">
                                  {(row.area_pct ?? 0) >= 2.4
                                    ? "Crítica"
                                    : (row.area_pct ?? 0) >= 1.35
                                      ? "Média"
                                      : "Baixa"}
                                </Badge>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ),
                }
              : null
        }
        overview={
          workspaceMode === "heatmap" ? (
            <ThermalHeatmapCard
              embedded
              summary={thermalSummary}
              metric={thermalMetric}
              onMetricChange={setThermalMetric}
              radiusPx={thermalRadiusPx}
              onRadiusPxChange={setThermalRadiusPx}
              intensity={thermalIntensity}
              onIntensityChange={setThermalIntensity}
              hoveredCellIndex={hoveredCellIndex}
              selectedCell={selectedCell}
              onClearSelectedCell={() => setSelectedCell(null)}
              filtersSummary={filtersSummaryText}
              onEditFilters={() => handleOpenFilters()}
              onViewAnomalies={() => setPanelTab("anomalies")}
              panelOpen={panelOpen}
              panelTab={panelTab}
            />
          ) : (
            <SeverityOverview
              assessment={assessment}
              selection={selection}
              filtersSummary={filtersSummaryText}
              onEditFilters={() => handleOpenFilters()}
              onResetFilters={() => setFilters(EMPTY_ANOMALY_FILTERS)}
              loading={loadingDetections}
              areaLabel={areaDisplayLabel}
              hoveredId={hoveredId}
              onHover={setHoveredId}
              onOpenAnomaly={openAnomaly}
              onWidenRadius={handleWidenRadius}
              focusTarget={focusTarget}
              onFocusTargetChange={setFocusTarget}
              onReincludeAll={() => setAllExcluded(false)}
            />
          )
        }
        anomalies={
          <AnomalyList
            rows={assessment.rows}
            excluded={assessment.excluded}
            selection={selection}
            from={centerPoint}
            hasSelection
            loading={loadingDetections}
            hoveredId={hoveredId}
            onHover={setHoveredId}
            onOpen={openAnomaly}
            onSelect={(id) => openAnomaly(id)}
            onInclude={(id) => toggleExcluded(id)}
            onIncludeAll={(included) => setAllExcluded(!included)}
            onToggleExcluded={toggleExcluded}
            onSetAllExcluded={setAllExcluded}
            filtersSummary={filtersSummaryText}
            onEditFilters={() => handleOpenFilters()}
          />
        }
        roads={
          <RoadExplorer
            rows={assessment.rows}
            inspection={roadInspection}
            hoveredId={hoveredId}
            onHover={setHoveredId}
            onOpenIssue={openAnomaly}
            onSelectRoadSummary={handleSelectRoadSummary}
            onClearInspection={() => setRoadInspection(null)}
          />
        }
      />

      {/* Filter Criteria Dialog Overlay */}
      {filtersOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFiltersOpen(false);
          }}
        >
          <AnomalyFiltersDialog
            filters={filters}
            location={locationPreset}
            pool={pointsPool}
            poolLoading={false}
            focusGroup={focusGroup}
            canCancel
            onApply={handleApplyFilters}
            onCancel={() => setFiltersOpen(false)}
          />
        </div>
      )}
    </div>
  );
};
