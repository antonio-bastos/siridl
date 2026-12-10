"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  CloudUpload,
  Cpu,
  ExternalLink,
  Eye,
  Flag,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type FalsePositiveReason = "shadow" | "wet_patch" | "tar_line";

interface DetectionItem {
  id: string;
  street?: string;
  parish?: string;
  severity?: string;
  status?: string;
  confidence?: number;
  area_pct?: number;
  image_url?: string;
  detected_at?: string;
  source?: string;
  road_class?: string;
  bbox?: Record<string, number>;
}

interface FlagState {
  loading?: boolean;
  flagged?: boolean;
  reasonLabel?: string;
  r2Uploaded?: boolean;
  r2Keys?: string[];
  localBackupDir?: string;
  error?: string | null;
}

const FALSE_POSITIVE_OPTIONS: { value: FalsePositiveReason; label: string }[] = [
  { value: "shadow", label: "Sombra" },
  { value: "wet_patch", label: "Mancha Húmida" },
  { value: "tar_line", label: "Linha de Alcatrão" },
];

export default function DetectionsFeedPage() {
  const [detections, setDetections] = React.useState<DetectionItem[]>([]);
  const [modelName, setModelName] = React.useState<string>("SIRI-DL");
  const [loading, setLoading] = React.useState<boolean>(true);
  const [selectedReason, setSelectedReason] = React.useState<Record<string, FalsePositiveReason>>({});
  const [flagStates, setFlagStates] = React.useState<Record<string, FlagState>>({});
  const [search, setSearch] = React.useState<string>("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "pending" | "flagged">("all");
  const [brokenImages, setBrokenImages] = React.useState<Record<string, boolean>>({});
  const [previewItem, setPreviewItem] = React.useState<DetectionItem | null>(null);

  const loadDetections = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/detections", { cache: "no-store" });
      const data = await res.json();
      setDetections(Array.isArray(data.anomalies) ? data.anomalies : []);
      if (typeof data.model === "string") {
        setModelName(data.model);
      }
    } catch {
      setDetections([]);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadDetections();
  }, [loadDetections]);

  const handleFlagFalsePositive = async (item: DetectionItem, reasonOverride?: FalsePositiveReason) => {
    const reason = reasonOverride ?? selectedReason[item.id] ?? "shadow";
    setFlagStates((prev) => ({
      ...prev,
      [item.id]: { loading: true, error: null },
    }));

    try {
      const res = await fetch("/api/active-learning/false-positive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          detection_id: item.id,
          reason,
          image_url: item.image_url,
          street: item.street,
          parish: item.parish,
          confidence: item.confidence,
          bbox: item.bbox,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setFlagStates((prev) => ({
          ...prev,
          [item.id]: {
            loading: false,
            flagged: false,
            error: data?.r2_error || data?.detail || "Falha ao enviar falso positivo.",
          },
        }));
        return;
      }

      setFlagStates((prev) => ({
        ...prev,
        [item.id]: {
          loading: false,
          flagged: true,
          reasonLabel: data.reason_label_pt ?? reason,
          r2Uploaded: Boolean(data.r2_uploaded),
          r2Keys: Array.isArray(data.r2_keys) ? data.r2_keys : [],
          localBackupDir: data.local_backup_dir,
          error: data.r2_error ?? null,
        },
      }));
    } catch {
      setFlagStates((prev) => ({
        ...prev,
        [item.id]: {
          loading: false,
          flagged: false,
          error: "Erro de rede ao contactar o serviço de Active Learning.",
        },
      }));
    }
  };

  const flaggedCount = React.useMemo(
    () => detections.filter((item) => Boolean(flagStates[item.id]?.flagged)).length,
    [detections, flagStates],
  );

  const filteredDetections = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return detections.filter((item) => {
      const isFlagged = Boolean(flagStates[item.id]?.flagged);
      if (statusFilter === "pending" && isFlagged) return false;
      if (statusFilter === "flagged" && !isFlagged) return false;
      if (!q) return true;
      return (
        item.id.toLowerCase().includes(q) ||
        (item.street ?? "").toLowerCase().includes(q) ||
        (item.parish ?? "").toLowerCase().includes(q)
      );
    });
  }, [detections, flagStates, search, statusFilter]);

  const hasFilters = search.trim() !== "" || statusFilter !== "all";

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 sm:p-6">
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border/70 bg-card/90 p-5 shadow-xs">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
              <Cpu className="size-4" />
              Revisão de Deteções e Melhoria do Modelo
            </div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Revisão de Deteções
            </h2>
            <p className="max-w-2xl text-sm text-muted-foreground">
              Modelo ativo: <span className="font-medium text-foreground">{modelName}</span> ·
              Sinalize falsos positivos para guardar o fotograma e ajudar a melhorar a precisão futura do sistema.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-xl border border-border/70 bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground tabular-nums">{detections.length}</span>
              <span>{detections.length === 1 ? "deteção" : "deteções"}</span>
              <span className="text-border">·</span>
              <span className="font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                {flaggedCount}
              </span>
              <span>{flaggedCount === 1 ? "sinalizada" : "sinalizadas"}</span>
            </div>
            <Button variant="outline" size="sm" onClick={() => void loadDetections()} disabled={loading}>
              <RefreshCw className={cn("mr-1.5 size-3.5", loading && "animate-spin")} />
              Atualizar
            </Button>
            <Button variant="secondary" size="sm" asChild>
              <Link href="/api/detections" target="_blank">
                Ver JSON
                <ExternalLink className="ml-1.5 size-3.5" />
              </Link>
            </Button>
          </div>
        </section>

        {/* Search & Status Filter Strip */}
        <section
          aria-label="Filtros do feed de deteções"
          className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-card p-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar por rua, freguesia ou ID..."
              aria-label="Pesquisar deteções"
              className="h-9 pl-9 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              value={statusFilter}
              onChange={(v) => setStatusFilter(v as "all" | "pending" | "flagged")}
              className="w-full sm:w-auto"
              options={[
                { value: "all", label: "Todas", shortLabel: "Todas" },
                { value: "pending", label: "Por rever", shortLabel: "Por rever" },
                { value: "flagged", label: "Sinalizadas", shortLabel: "Sinalizadas" },
              ]}
            />
            {hasFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                }}
                className="h-9 gap-1.5 text-xs"
              >
                <RotateCcw className="size-3.5" />
                Limpar
              </Button>
            )}
          </div>
        </section>

        {loading ? (
          <div className="grid gap-3" aria-busy="true">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-border/70 bg-card p-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-3.5">
                  <Skeleton className="h-14 w-20 shrink-0 rounded-xl" />
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-52" />
                    <Skeleton className="h-3 w-72" />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Skeleton className="h-9 w-32 rounded-lg" />
                  <Skeleton className="h-9 w-28 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        ) : detections.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-card p-10 text-center">
            <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Cpu className="size-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">
                Nenhuma deteção disponível no momento
              </p>
              <p className="text-xs text-muted-foreground">
                As deteções recentes surgirão aqui assim que forem processadas pelo modelo.
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void loadDetections()} className="gap-1.5">
              <RefreshCw className="size-3.5" />
              Atualizar
            </Button>
          </div>
        ) : filteredDetections.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-card p-10 text-center">
            <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Search className="size-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">
                Nenhuma deteção corresponde à pesquisa
              </p>
              <p className="text-xs text-muted-foreground">
                Limpe a pesquisa ou altere o filtro de estado para voltar a ver todas as deteções.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearch("");
                setStatusFilter("all");
              }}
              className="gap-1.5"
            >
              <RotateCcw className="size-3.5" />
              Limpar pesquisa
            </Button>
          </div>
        ) : (
          <div className="grid gap-3">
            {filteredDetections.map((item) => {
              const state = flagStates[item.id];
              const reason = selectedReason[item.id] ?? "shadow";
              const confPct =
                typeof item.confidence === "number"
                  ? `${Math.round(item.confidence * 100)}%`
                  : "—";
              const showThumbnail = Boolean(item.image_url) && !brokenImages[item.id];

              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-border/70 bg-card p-4 shadow-xs transition-colors hover:border-border sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-start gap-3.5">
                    {showThumbnail ? (
                      <button
                        type="button"
                        onClick={() => setPreviewItem(item)}
                        title="Ampliar fotografia da deteção"
                        className="group relative h-14 w-20 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-border/80 bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                      >
                        <img
                          src={item.image_url}
                          alt={item.street || `Deteção ${item.id}`}
                          onError={() =>
                            setBrokenImages((prev) => ({ ...prev, [item.id]: true }))
                          }
                          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                        />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity group-hover:opacity-100">
                          <Eye className="size-4 text-white" />
                        </span>
                      </button>
                    ) : (
                      <div className="flex h-14 w-20 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <AlertTriangle className="size-5" />
                      </div>
                    )}
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-muted-foreground">
                          {item.id}
                        </span>
                        <span className="truncate font-semibold text-foreground">
                          {item.street || "Via Municipal (Loulé)"}
                        </span>
                        {item.parish && (
                          <Badge variant="outline" className="text-[11px]">
                            {item.parish}
                          </Badge>
                        )}
                        {item.severity && (
                          <Badge
                            variant={item.severity === "Crítica" || item.severity === "Alta" ? "destructive" : "secondary"}
                            className="text-[11px]"
                          >
                            {item.severity}
                          </Badge>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
                        <span>Confiança: {confPct}</span>
                        {typeof item.area_pct === "number" && (
                          <span>Cobertura: {item.area_pct.toFixed(2)}%</span>
                        )}
                        {item.road_class && <span>Via: {item.road_class}</span>}
                        {item.detected_at && (
                          <span>{new Date(item.detected_at).toLocaleString("pt-PT")}</span>
                        )}
                      </div>

                      {state?.flagged && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="size-3.5" />
                          <span>
                            Falso positivo ({state.reasonLabel}) registado para melhoria do modelo
                          </span>
                        </div>
                      )}

                      {state?.error && (
                        <div className="flex items-center gap-1.5 pt-1 text-xs text-amber-600 dark:text-amber-400">
                          <ShieldAlert className="size-3.5" />
                          <span>{state.error}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto">
                    <select
                      aria-label={`Motivo de falso positivo para ${item.id}`}
                      value={reason}
                      disabled={Boolean(state?.loading || state?.flagged)}
                      onChange={(e) =>
                        setSelectedReason((prev) => ({
                          ...prev,
                          [item.id]: e.target.value as FalsePositiveReason,
                        }))
                      }
                      className="h-9 min-w-0 flex-1 cursor-pointer rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 sm:flex-initial"
                    >
                      {FALSE_POSITIVE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    <Button
                      size="sm"
                      variant={state?.flagged ? "secondary" : "outline"}
                      disabled={Boolean(state?.loading || state?.flagged)}
                      onClick={() => void handleFlagFalsePositive(item)}
                      className="gap-1.5"
                    >
                      {state?.loading ? (
                        <CloudUpload className="size-3.5 animate-pulse" />
                      ) : (
                        <Flag className="size-3.5" />
                      )}
                      {state?.flagged ? "Sinalizado" : "Falso Positivo"}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Detection Image Preview Dialog */}
        <Dialog open={!!previewItem} onOpenChange={(open) => !open && setPreviewItem(null)}>
          <DialogContent className="max-w-2xl">
            {previewItem && (
              <>
                <DialogHeader>
                  <DialogTitle className="flex flex-wrap items-center gap-2">
                    <span>{previewItem.street || "Via Municipal (Loulé)"}</span>
                    <Badge variant="outline" className="font-mono text-xs">
                      {previewItem.id}
                    </Badge>
                  </DialogTitle>
                  <DialogDescription>
                    {[
                      previewItem.parish,
                      previewItem.road_class,
                      previewItem.detected_at
                        ? new Date(previewItem.detected_at).toLocaleString("pt-PT")
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </DialogDescription>
                </DialogHeader>

                {previewItem.image_url && (
                  <div className="overflow-hidden rounded-xl border border-border bg-black">
                    <img
                      src={previewItem.image_url}
                      alt={previewItem.street || `Deteção ${previewItem.id}`}
                      className="max-h-[60vh] w-full object-contain"
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-muted/30 p-3 text-xs sm:grid-cols-3">
                  <div>
                    <p className="text-muted-foreground">Confiança</p>
                    <p className="mt-0.5 font-mono font-semibold text-foreground tabular-nums">
                      {typeof previewItem.confidence === "number"
                        ? `${Math.round(previewItem.confidence * 100)}%`
                        : "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Cobertura na imagem</p>
                    <p className="mt-0.5 font-mono font-semibold text-foreground tabular-nums">
                      {typeof previewItem.area_pct === "number"
                        ? `${previewItem.area_pct.toFixed(2)}%`
                        : "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Gravidade</p>
                    <p className="mt-0.5 font-semibold text-foreground">
                      {previewItem.severity || "—"}
                    </p>
                  </div>
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>
      </div>
  );
}
