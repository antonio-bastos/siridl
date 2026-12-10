"use client";

import React from "react";
import L from "leaflet";
import {
  Circle,
  CircleMarker,
  MapContainer,
  Marker,
  Polygon,
  Polyline,
  Popup,
  Rectangle,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { Globe, Layers, LocateFixed, Maximize2, Minimize2, Minus, Plus, Route, ShieldAlert } from "lucide-react";
import { MvtTileLayer } from "@/components/map/mvt-tile-layer";
import { LOULE_PARISH_POLYGONS } from "@/models/loule-parishes-geojson";
import { cn } from "@/lib/utils";
import {
  ANOMALY_TYPE_OPTIONS,
  REPAIR_STATUS_OPTIONS,
  SEVERITY_LABEL,
  clampRadius,
  formatAreaPct,
  groupedNumber,
  labelOf,
  radiusLabel,
  selectionBounds,
  type AnomalyPoint,
  type AssessedAnomaly,
  type SectorSelection,
  type SeverityBand,
} from "@/models/road-anomalies";
import type { ThermalHeatmapSummary } from "@/models/thermal-heatmap";
import { AnomalyPopupCard, type PopupCardBadgeTone } from "./anomaly-popup-card";
import { SEVERITY_COLOR_VAR } from "./anomaly-list";
import { FIT_PAD, bringIntoView, type MapCover } from "./map-view";
import { PIN_PANE, PinCanvas, type PinLook } from "./pin-canvas";

export type MapTool = "point" | "area";

export interface RoadMarkerPin {
  lat: number;
  lng: number;
  name: string;
  count: number;
}

export interface MapPatrolRoute {
  route_code: string;
  device_id?: string;
  iniciada_em: string;
  terminada_em?: string | null;
  status?: string;
  distance_m: number;
  anomalies_count: number;
  anomaly_codes: string[];
  points: [number, number][];
  color: string;
  freshnessLabel: string;
}

export interface AnomalyMapProps {
  center: [number, number];
  zoom?: number;
  cover?: MapCover;
  selection: SectorSelection | null;
  points: AnomalyPoint[];
  rows: AssessedAnomaly[];
  hoveredId: number | null;
  onHover: (id: number | null) => void;
  onSelectPoint: (lat: number, lng: number) => void;
  onSelectArea?: (selection: SectorSelection) => void;
  onOpenAnomaly: (id: number) => void;
  onRadius?: (radiusM: number) => void;
  tool?: MapTool;
  onTool?: (tool: MapTool) => void;
  showPins?: boolean;
  fitRevision?: number;
  roadPin?: RoadMarkerPin | null;
  onRoadClick?: (lat: number, lng: number) => void;
  heatmapSummary?: ThermalHeatmapSummary;
  selectedParish?: string;
  routes?: MapPatrolRoute[];
  selectedRouteCode?: string | null;
  onSelectRoute?: (routeCode: string) => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  children?: React.ReactNode;
}

function resolveParishPolygons(selectedParish?: string): [number, number][][] | null {
  if (!selectedParish || selectedParish === "all") return null;
  if (LOULE_PARISH_POLYGONS[selectedParish]) {
    return LOULE_PARISH_POLYGONS[selectedParish];
  }
  const norm = selectedParish.trim().toLowerCase();
  const aliases: Record<string, string> = {
    "são clemente": "Loulé (São Clemente)",
    "são sebastião": "Loulé (São Sebastião)",
    "loulé": "Loulé (São Clemente)",
    vilamoura: "Quarteira",
  };
  const mapped = aliases[norm];
  if (mapped && LOULE_PARISH_POLYGONS[mapped]) {
    return LOULE_PARISH_POLYGONS[mapped];
  }
  const match = Object.keys(LOULE_PARISH_POLYGONS).find((k) =>
    k.toLowerCase().includes(norm),
  );
  return match ? LOULE_PARISH_POLYGONS[match] : null;
}

type Basemap = "map" | "satellite";

const BASEMAP_STORAGE_KEY = "siridl:location-basemap";
const DEFAULT_CENTER: [number, number] = [37.1375, -8.0231];

const SEVERITY_TONE: Record<SeverityBand, PopupCardBadgeTone> = {
  low: "good",
  moderate: "warning",
  critical: "serious",
};

const readStoredBasemap = (): Basemap => {
  try {
    return window.localStorage.getItem(BASEMAP_STORAGE_KEY) === "satellite" ? "satellite" : "map";
  } catch {
    return "map";
  }
};

const writeStoredBasemap = (basemap: Basemap) => {
  try {
    window.localStorage.setItem(BASEMAP_STORAGE_KEY, basemap);
    window.dispatchEvent(new Event("storage"));
  } catch {
    // ignore storage failures
  }
};

const stopLeafletBubble = (el: HTMLElement | null) => {
  if (!el) return;
  L.DomEvent.disableClickPropagation(el);
  L.DomEvent.disableScrollPropagation(el);
};

/* ------------------------------------------------------------------ */
/* Canvas pin clustering / rendering helpers                           */
/* ------------------------------------------------------------------ */

interface PinCluster {
  key: string;
  lat: number;
  lng: number;
  points: AnomalyPoint[];
  worstSeverity: SeverityBand;
}

const severityRank = (s: SeverityBand): number => (s === "critical" ? 3 : s === "moderate" ? 2 : 1);

const clusterGridDeg = (zoom: number): number => {
  if (zoom >= 15) return 0;
  if (zoom === 14) return 0.0018;
  if (zoom === 13) return 0.0038;
  if (zoom === 12) return 0.0075;
  return 0.015;
};

const buildClusters = (
  points: AnomalyPoint[],
  rowById: Map<number, AssessedAnomaly>,
  zoom: number,
): PinCluster[] => {
  const step = clusterGridDeg(zoom);
  if (step === 0) {
    return points.map((p) => {
      const assessed = rowById.get(p.id);
      const sev: SeverityBand =
        assessed?.severity ?? (p.area_pct >= 2.0 ? "critical" : p.area_pct >= 0.8 ? "moderate" : "low");
      return {
        key: `p-${p.id}`,
        lat: p.latitude,
        lng: p.longitude,
        points: [p],
        worstSeverity: sev,
      };
    });
  }

  const buckets = new Map<string, AnomalyPoint[]>();
  for (const p of points) {
    const gx = Math.round(p.latitude / step);
    const gy = Math.round(p.longitude / step);
    const key = `${gx}:${gy}`;
    const list = buckets.get(key);
    if (list) list.push(p);
    else buckets.set(key, [p]);
  }

  const clusters: PinCluster[] = [];
  for (const [key, group] of buckets) {
    let latSum = 0;
    let lngSum = 0;
    let worst: SeverityBand = "low";
    for (const p of group) {
      latSum += p.latitude;
      lngSum += p.longitude;
      const assessed = rowById.get(p.id);
      const sev: SeverityBand =
        assessed?.severity ?? (p.area_pct >= 2.0 ? "critical" : p.area_pct >= 0.8 ? "moderate" : "low");
      if (severityRank(sev) > severityRank(worst)) worst = sev;
    }
    clusters.push({
      key,
      lat: latSum / group.length,
      lng: lngSum / group.length,
      points: group,
      worstSeverity: worst,
    });
  }
  return clusters;
};

const clusterIcon = (count: number, worst: SeverityBand, hot: boolean) => {
  const color = SEVERITY_COLOR_VAR[worst];
  const size = count >= 15 ? 36 : count >= 5 ? 32 : 28;
  return L.divIcon({
    className: cn("siri-pin-group", hot && "siri-pin-active"),
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<span style="width:${size}px;height:${size}px;background:${color};--group-bg:${color};">${count}</span>`,
  });
};

const roadBeaconIcon = (road: RoadMarkerPin) =>
  L.divIcon({
    className: "poi-marker",
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    html: `<span style="width:34px;height:34px;background:#0f9488;color:#fff;font-weight:700;font-size:12px;">${road.count}</span>`,
  });

/* ------------------------------------------------------------------ */
/* Map Event Bridges & Viewport Controllers                            */
/* ------------------------------------------------------------------ */

const ViewportBridge: React.FC<{
  selection: SectorSelection | null;
  fitRevision: number;
  cover?: MapCover;
  onZoomChange: (zoom: number) => void;
}> = ({ selection, fitRevision, cover, onZoomChange }) => {
  const map = useMap();
  const initialFitDone = React.useRef(false);

  useMapEvents({
    zoomend: () => onZoomChange(map.getZoom()),
  });

  React.useEffect(() => {
    onZoomChange(map.getZoom());
  }, [map, onZoomChange]);

  React.useEffect(() => {
    if (!selection) return;
    if (!initialFitDone.current || fitRevision > 0) {
      initialFitDone.current = true;
      const b = selectionBounds(selection);
      const bounds = L.latLngBounds([b.south, b.west], [b.north, b.east]);
      bringIntoView(map, bounds, cover);
    }
  }, [map, selection, fitRevision, cover]);

  React.useEffect(() => {
    const onResize = () => map.invalidateSize();
    window.addEventListener("resize", onResize);
    const container = map.getContainer();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
    ro?.observe(container);
    return () => {
      window.removeEventListener("resize", onResize);
      ro?.disconnect();
    };
  }, [map]);

  return null;
};

const RoadClickListener: React.FC<{
  enabled: boolean;
  onRoadClick?: (lat: number, lng: number) => void;
}> = ({ enabled, onRoadClick }) => {
  useMapEvents({
    click: (e) => {
      if (!enabled || !onRoadClick) return;
      onRoadClick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
};

const AnomalyPinLayer: React.FC<{
  points: AnomalyPoint[];
  rows: AssessedAnomaly[];
  hoveredId: number | null;
  onHover: (id: number | null) => void;
  onOpenAnomaly: (id: number) => void;
}> = ({ points, rows, hoveredId, onHover, onOpenAnomaly }) => {
  const map = useMap();
  const [zoom, setZoom] = React.useState(() => map.getZoom());
  const [pinnedId, setPinnedId] = React.useState<number | null>(null);
  const renderer = React.useMemo(() => new PinCanvas(), []);

  useMapEvents({
    zoomend: () => setZoom(map.getZoom()),
  });

  const rowById = React.useMemo(() => {
    const m = new Map<number, AssessedAnomaly>();
    for (const r of rows) m.set(r.id, r);
    return m;
  }, [rows]);

  const clusters = React.useMemo(() => buildClusters(points, rowById, zoom), [points, rowById, zoom]);

  return (
    <>
      {clusters.map((cluster) => {
        if (cluster.points.length > 1) {
          const hot = cluster.points.some((p) => p.id === hoveredId);
          return (
            <Marker
              key={cluster.key}
              position={[cluster.lat, cluster.lng]}
              icon={clusterIcon(cluster.points.length, cluster.worstSeverity, hot)}
              eventHandlers={{
                click: (e) => {
                  L.DomEvent.stopPropagation(e);
                  map.setView([cluster.lat, cluster.lng], Math.min(17, map.getZoom() + 2), { animate: true });
                },
              }}
            >
              <Tooltip direction="top" offset={[0, -14]} className="map-card-tip" opacity={1}>
                <div className="w-max max-w-xs px-3.5 py-2.5 text-xs">
                  <div className="font-semibold text-foreground">
                    {cluster.points.length} anomalias nesta zona
                  </div>
                  <div className="mt-0.5 text-[11px] text-muted-foreground">
                    Clique para ampliar e inspecionar individualmente
                  </div>
                </div>
              </Tooltip>
            </Marker>
          );
        }

        const point = cluster.points[0];
        const row = rowById.get(point.id);
        const severity: SeverityBand =
          row?.severity ?? (point.area_pct >= 2.0 ? "critical" : point.area_pct >= 0.8 ? "moderate" : "low");
        const isPinned = pinnedId === point.id;
        const hot = hoveredId === point.id || isPinned;
        const pinColor = SEVERITY_COLOR_VAR[severity];
        const pathOptions: L.CircleMarkerOptions & Partial<PinLook> = {
          renderer,
          pane: PIN_PANE,
          radius: 14,
          stroke: false,
          color: pinColor,
          fillColor: pinColor,
          fillOpacity: 1,
          pinColor,
          pinHotColor: pinColor,
          pinHot: hot,
        };

        const cardProps = {
          photo: row?.image_url,
          placeholder: "photo" as const,
          badge: {
            label: SEVERITY_LABEL[severity],
            tone: SEVERITY_TONE[severity],
            dot: SEVERITY_COLOR_VAR[severity],
          },
          reference: row ? `#${row.reference}` : undefined,
          title: row?.title || labelOf(ANOMALY_TYPE_OPTIONS, point.anomaly_type),
          location: row?.street || labelOf(REPAIR_STATUS_OPTIONS, point.repair_status),
          place: row ? `${row.locality || row.city} · ${row.road_class}` : undefined,
          coverage: formatAreaPct(point.area_pct),
          specs: [
            `${(point.confidence * 100).toFixed(0)}% Confiança`,
            `${point.patrol_passes} ${point.patrol_passes === 1 ? "passagem" : "passagens"}`,
          ],
          detections: row?.detections,
          imageWidth: row?.image_width,
          imageHeight: row?.image_height,
          confidence: point.confidence,
          action: {
            label: "Abrir telemetria completa",
            onClick: () => onOpenAnomaly(point.id),
          },
        };

        return (
          <CircleMarker
            key={point.id}
            center={[point.latitude, point.longitude]}
            radius={14}
            pane={PIN_PANE}
            {...({ renderer } as Record<string, unknown>)}
            pathOptions={pathOptions}
            eventHandlers={{
              mouseover: () => onHover(point.id),
              mouseout: () => onHover(null),
              click: (e) => {
                L.DomEvent.stopPropagation(e);
              },
              popupopen: () => setPinnedId(point.id),
              popupclose: () => setPinnedId((prev) => (prev === point.id ? null : prev)),
            }}
          >
            {!isPinned && (
              <Tooltip
                direction="top"
                offset={[0, -28]}
                className="map-card-tip"
                opacity={1}
              >
                <AnomalyPopupCard {...cardProps} />
              </Tooltip>
            )}
            <Popup
              offset={[0, -26]}
              className="map-card-tip"
              closeButton
              autoPan
              autoPanPaddingTopLeft={[16, 76]}
              autoPanPaddingBottomRight={[16, 24]}
            >
              <AnomalyPopupCard {...cardProps} />
            </Popup>
          </CircleMarker>
        );
      })}
    </>
  );
};

const MapControlsOverlay: React.FC<{
  basemap: Basemap;
  onBasemapChange: (next: Basemap) => void;
  selection: SectorSelection | null;
  cover?: MapCover;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}> = ({ basemap, onBasemapChange, selection, cover, isFullscreen, onToggleFullscreen }) => {
  const map = useMap();

  const fitMunicipalBounds = () => {
    if (selection) {
      const b = selectionBounds(selection);
      bringIntoView(map, L.latLngBounds([b.south, b.west], [b.north, b.east]), cover);
    } else {
      map.setView(DEFAULT_CENTER, 12, { animate: true });
    }
  };

  return (
    <div
      ref={stopLeafletBubble}
      className="pointer-events-auto absolute bottom-5 left-4 z-[600] flex flex-col gap-2"
    >
      <div className="flex w-fit items-center overflow-hidden rounded-xl border border-border/80 bg-card/95 p-1 shadow-lg backdrop-blur-md">
        <button
          type="button"
          aria-label="Mapa"
          title="Mapa"
          onClick={() => onBasemapChange("map")}
          className={cn(
            "flex h-7 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs font-medium transition-colors sm:px-2.5",
            basemap === "map" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Layers className="size-3.5" />
          <span className="hidden sm:inline">Mapa</span>
        </button>
        <button
          type="button"
          aria-label="Satélite"
          title="Satélite"
          onClick={() => onBasemapChange("satellite")}
          className={cn(
            "flex h-7 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs font-medium transition-colors sm:px-2.5",
            basemap === "satellite"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Globe className="size-3.5" />
          <span className="hidden sm:inline">Satélite</span>
        </button>
      </div>

      <div className="flex w-fit items-center overflow-hidden rounded-xl border border-border/80 bg-card/95 p-1 shadow-lg backdrop-blur-md">
        <button
          type="button"
          aria-label="Ampliar mapa"
          onClick={() => map.zoomIn()}
          className="flex size-7 cursor-pointer items-center justify-center rounded-lg text-foreground transition-colors hover:bg-muted"
        >
          <Plus className="size-4" />
        </button>
        <button
          type="button"
          aria-label="Reduzir mapa"
          onClick={() => map.zoomOut()}
          className="flex size-7 cursor-pointer items-center justify-center rounded-lg text-foreground transition-colors hover:bg-muted"
        >
          <Minus className="size-4" />
        </button>
        <div className="mx-0.5 h-4 w-px bg-border" />
        <button
          type="button"
          aria-label="Centrar no Concelho de Loulé"
          title="Centrar no Concelho de Loulé"
          onClick={fitMunicipalBounds}
          className="flex size-7 cursor-pointer items-center justify-center rounded-lg text-foreground transition-colors hover:bg-muted"
        >
          <LocateFixed className="size-3.5" />
        </button>
        {onToggleFullscreen && (
          <>
            <div className="mx-0.5 h-4 w-px bg-border" />
            <button
              type="button"
              aria-label={isFullscreen ? "Sair do ecrã inteiro" : "Ecrã inteiro"}
              aria-pressed={Boolean(isFullscreen)}
              title={isFullscreen ? "Sair do ecrã inteiro  Esc" : "Ecrã inteiro  F"}
              onClick={onToggleFullscreen}
              className="flex size-7 cursor-pointer items-center justify-center rounded-lg text-foreground transition-colors hover:bg-muted"
            >
              {isFullscreen ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
            </button>
          </>
        )}
      </div>
    </div>
  );
};

const FitRouteBounds: React.FC<{ routePoints?: [number, number][] | null }> = ({ routePoints }) => {
  const map = useMap();
  React.useEffect(() => {
    if (!routePoints || routePoints.length === 0) return;
    if (routePoints.length === 1) {
      map.setView(routePoints[0], 16, { animate: true });
      return;
    }
    const bounds = L.latLngBounds(routePoints);
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [56, 56], maxZoom: 16 });
    }
  }, [map, routePoints]);
  return null;
};

export const AnomalyMapInner: React.FC<AnomalyMapProps> = ({
  center,
  zoom = 12,
  cover,
  selection,
  points,
  rows,
  hoveredId,
  onHover,
  onOpenAnomaly,
  showPins = true,
  fitRevision = 0,
  roadPin,
  onRoadClick,
  selectedParish,
  routes = [],
  selectedRouteCode,
  onSelectRoute,
  isFullscreen,
  onToggleFullscreen,
  children,
}) => {
  const [basemap, setBasemap] = React.useState<Basemap>("map");
  const [, setCurrentZoom] = React.useState(zoom);
  const parishPolygons = React.useMemo(
    () => resolveParishPolygons(selectedParish),
    [selectedParish],
  );

  React.useEffect(() => {
    setBasemap(readStoredBasemap());
  }, []);

  const handleBasemapChange = (next: Basemap) => {
    setBasemap(next);
    writeStoredBasemap(next);
  };

  const activeRadiusM = selection?.kind === "circle" ? clampRadius(selection.radiusM) : null;

  return (
    <div className="siri-map relative isolate z-0 h-full w-full overflow-hidden bg-muted">
      <MapContainer
        center={center ?? DEFAULT_CENTER}
        zoom={zoom}
        zoomControl={false}
        attributionControl={false}
        className="h-full w-full"
      >
        {basemap === "satellite" ? (
          <>
            <TileLayer
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              maxZoom={19}
            />
            <TileLayer
              url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
              maxZoom={19}
            />
          </>
        ) : (
          <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} />
        )}

        {/* Selected CAOP 2025 Parish Outline */}
        {parishPolygons &&
          parishPolygons.map((ring, idx) => (
            <Polygon
              key={`${selectedParish}-${idx}`}
              positions={ring}
              pathOptions={{
                color: "#f59e0b",
                weight: 3,
                opacity: 0.95,
                dashArray: "8 4",
                fillColor: "#f59e0b",
                fillOpacity: 0.12,
                interactive: false,
              }}
            />
          ))}

        {/* Recorded /captura Patrol Routes (freshness color-coded & clickable) */}
        <FitRouteBounds
          routePoints={
            selectedRouteCode && selectedRouteCode !== "all"
              ? routes.find((r) => r.route_code === selectedRouteCode)?.points ?? null
              : null
          }
        />
        {routes.map((route) => {
          if (!route.points || route.points.length === 0) return null;
          const isSelected = selectedRouteCode === route.route_code;
          const dt = new Date(route.iniciada_em).toLocaleString("pt-PT", {
            day: "2-digit",
            month: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
          });
          const label = `${route.route_code} · ${dt} · ${(route.distance_m / 1000).toFixed(2)} km · ${route.freshnessLabel}`;
          return (
            <React.Fragment key={route.route_code}>
              {route.points.length >= 2 && (
                <>
                  <Polyline
                    positions={route.points}
                    pathOptions={{
                      color: route.color,
                      weight: isSelected ? 11 : 7,
                      opacity: isSelected ? 0.35 : 0.2,
                      lineCap: "round",
                      lineJoin: "round",
                    }}
                    eventHandlers={{
                      click: (e) => {
                        L.DomEvent.stopPropagation(e);
                        onSelectRoute?.(route.route_code);
                      },
                    }}
                  />
                  <Polyline
                    positions={route.points}
                    pathOptions={{
                      color: route.color,
                      weight: isSelected ? 5.5 : 3.5,
                      opacity: isSelected ? 1 : 0.88,
                      lineCap: "round",
                      lineJoin: "round",
                    }}
                    eventHandlers={{
                      click: (e) => {
                        L.DomEvent.stopPropagation(e);
                        onSelectRoute?.(route.route_code);
                      },
                    }}
                  >
                    <Tooltip sticky>{label}</Tooltip>
                  </Polyline>
                </>
              )}
              <CircleMarker
                center={route.points[0]}
                radius={isSelected ? 7 : 5}
                pathOptions={{ color: "#ffffff", weight: 2, fillColor: route.color, fillOpacity: 1 }}
                eventHandlers={{
                  click: (e) => {
                    L.DomEvent.stopPropagation(e);
                    onSelectRoute?.(route.route_code);
                  },
                }}
              >
                <Tooltip direction="top">Início · {route.route_code}</Tooltip>
              </CircleMarker>
              {isSelected && route.points.length > 1 && (
                <CircleMarker
                  center={route.points[route.points.length - 1]}
                  radius={7}
                  pathOptions={{ color: "#ffffff", weight: 2, fillColor: "#f43f5e", fillOpacity: 1 }}
                >
                  <Tooltip direction="top">Fim · {route.route_code}</Tooltip>
                </CircleMarker>
              )}
            </React.Fragment>
          );
        })}

        {/* Optional sector boundary highlight when inspecting a narrowed custom sector */}
        {selection && selection.kind === "circle" && activeRadiusM !== null && activeRadiusM < 20_000 && (
          <Circle
            center={[selection.lat, selection.lng]}
            radius={activeRadiusM}
            pathOptions={{
              color: "#0f9488",
              weight: 1.8,
              dashArray: "4 4",
              fillColor: "#0f9488",
              fillOpacity: 0.06,
              interactive: false,
            }}
          />
        )}

        {selection && selection.kind === "rect" && (
          <Rectangle
            bounds={[
              [selection.south, selection.west],
              [selection.north, selection.east],
            ]}
            pathOptions={{
              color: "#0f9488",
              weight: 2,
              fillColor: "#0f9488",
              fillOpacity: 0.08,
              interactive: false,
            }}
          />
        )}

        {selection && selection.kind === "polygon" && selection.points.length >= 3 && (
          <Polygon
            positions={selection.points}
            pathOptions={{
              color: "#0f9488",
              weight: 2,
              fillColor: "#0f9488",
              fillOpacity: 0.08,
              interactive: false,
            }}
          />
        )}

        {/* Thermal Heatmap Canvas Layer or additional custom Leaflet overlays */}
        {children}

        {/* PostGIS Vector Tiles (ST_AsMVT 60 FPS) */}
        <MvtTileLayer enabled />

        {/* Live Telemetry Anomaly Pins */}
        {showPins && (
          <AnomalyPinLayer
            points={points}
            rows={rows}
            hoveredId={hoveredId}
            onHover={onHover}
            onOpenAnomaly={onOpenAnomaly}
          />
        )}

        {/* Clicked Road Diagnostic Pin */}
        {roadPin && (
          <Marker position={[roadPin.lat, roadPin.lng]} icon={roadBeaconIcon(roadPin)}>
            <Tooltip direction="top" offset={[0, -18]} className="map-card-tip" opacity={1}>
              <div className="flex w-max max-w-xs items-center gap-2.5 px-3.5 py-2.5 text-xs">
                <Route className="size-4 shrink-0 text-primary" />
                <div className="min-w-0">
                  <div className="font-semibold text-foreground">{roadPin.name}</div>
                  <div className="whitespace-nowrap text-[11px] text-muted-foreground">
                    {roadPin.count} {roadPin.count === 1 ? "anomalia registada" : "anomalias registadas"}
                  </div>
                </div>
              </div>
            </Tooltip>
          </Marker>
        )}

        <ViewportBridge
          selection={selection}
          fitRevision={fitRevision}
          cover={cover}
          onZoomChange={setCurrentZoom}
        />
        <RoadClickListener enabled={!!onRoadClick} onRoadClick={onRoadClick} />
        <MapControlsOverlay
          basemap={basemap}
          onBasemapChange={handleBasemapChange}
          selection={selection}
          cover={cover}
          isFullscreen={isFullscreen}
          onToggleFullscreen={onToggleFullscreen}
        />
      </MapContainer>

      {/* Subtle status legend bottom-center on desktop when circle selection is active */}
      {activeRadiusM !== null && activeRadiusM < 20_000 && (
        <div className="pointer-events-none absolute bottom-5 left-1/2 z-[500] hidden -translate-x-1/2 items-center gap-1.5 rounded-full border border-border/80 bg-card/90 px-3 py-1 text-[11px] font-medium text-muted-foreground shadow-sm backdrop-blur-md md:flex">
          <ShieldAlert className="size-3 text-primary" />
          Raio de análise: {radiusLabel(activeRadiusM)}
        </div>
      )}
    </div>
  );
};

export default AnomalyMapInner;
