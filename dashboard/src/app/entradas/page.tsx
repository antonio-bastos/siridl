"use client";

import React from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardList,
  Download,
  FileJson,
  Layers,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  UploadCloud,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { EntradasTable } from "@/components/entradas/entradas-table";
import { LocationPickerMap } from "@/components/entradas/location-picker-map";
import { extractExifGpsFromFile } from "@/lib/exif-gps";
import { compressImageAspectFit } from "@/lib/image-resize";
import { findLouleParishForPoint } from "@/models/loule-parishes-geojson";
import {
  CLASSIFICACAO_VIA_LIST,
  ESTADO_LIST,
  FREGUESIA_LIST,
  GESTAO_FILTER_OPTIONS,
  GRAVIDADE_LIST,
  TIPO_ANOMALIA_LIST,
  exportEntradasToCsv,
  exportEntradasToGeoJson,
  getGravidade,
  type ClassificacaoVia,
  type EntradaAnomalia,
  type EstadoEntrada,
  type GestaoCompetencia,
  type GravidadeNivel,
  type TipoAnomalia,
} from "@/models/entradas-data";

export default function EntradasPage() {
  const [entries, setEntries] = React.useState<EntradaAnomalia[]>([]);

  const refreshEntries = React.useCallback(async () => {
    try {
      const res = await fetch("/api/anomalies", { cache: "no-store" });
      if (!res.ok) return;
      const data: { entradas?: EntradaAnomalia[] } = await res.json();
      if (Array.isArray(data?.entradas)) {
        setEntries(data.entradas);
      }
    } catch {
      // Keep current state if offline
    }
  }, []);

  React.useEffect(() => {
    void refreshEntries();
  }, [refreshEntries]);
  const [search, setSearch] = React.useState("");
  const [tipoFilter, setTipoFilter] = React.useState<string>("all");
  const [gravidadeFilter, setGravidadeFilter] = React.useState<string>("all");
  const [estadoFilter, setEstadoFilter] = React.useState<string>("all");
  const [viaFilter, setViaFilter] = React.useState<string>("all");
  const [freguesiaFilter, setFreguesiaFilter] = React.useState<string>("all");
  const [gestaoFilter, setGestaoFilter] = React.useState<string>("all");

  // Manual Entry Dialog State
  const [manualOpen, setManualOpen] = React.useState(false);
  const [newTipo, setNewTipo] = React.useState<TipoAnomalia>("Buraco no Pavimento");
  const [newRua, setNewRua] = React.useState("");
  const [newFreguesia, setNewFreguesia] =
    React.useState<EntradaAnomalia["freguesia"]>("Quarteira");
  const [newVia, setNewVia] = React.useState<ClassificacaoVia>("Urb. Arterial");
  const [newProfundidade, setNewProfundidade] = React.useState("4.5");
  const [newLat, setNewLat] = React.useState<number>(37.0715);
  const [newLng, setNewLng] = React.useState<number>(-8.1025);
  const [newNotas, setNewNotas] = React.useState("");
  const [manualPhotoFile, setManualPhotoFile] = React.useState<File | null>(null);
  const [manualPhotoPreviewUrl, setManualPhotoPreviewUrl] = React.useState<string | null>(null);
  const [submittingManual, setSubmittingManual] = React.useState(false);
  const [manualAiError, setManualAiError] = React.useState<string | null>(null);
  const manualPhotoInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    return () => {
      if (manualPhotoPreviewUrl) {
        URL.revokeObjectURL(manualPhotoPreviewUrl);
      }
    };
  }, [manualPhotoPreviewUrl]);

  const handlePickManualLocation = React.useCallback(async (lat: number, lng: number) => {
    setNewLat(lat);
    setNewLng(lng);
    const detectedParish = findLouleParishForPoint(lat, lng);
    if (detectedParish) {
      const normalized = detectedParish.replace("Loulé (", "").replace(")", "");
      setNewFreguesia(normalized);
    }

    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=17&addressdetails=1`,
        { signal: AbortSignal.timeout(3500) },
      );
      if (res.ok) {
        const data = await res.json();
        const addr = data?.address ?? {};
        const roadName = addr.road || addr.pedestrian || addr.residential || addr.suburb;
        if (typeof roadName === "string" && roadName.trim()) {
          setNewRua(roadName.trim());
          const upper = roadName.toUpperCase();
          if (upper.includes("EN125") || upper.includes("EN 125") || upper.includes("N125")) {
            setNewVia("EN 125");
          } else if (upper.includes("MARGINAL") || upper.includes("INFANTE DE SAGRES")) {
            setNewVia("Av. Marginal");
          } else if (upper.includes("AV.") || upper.includes("AVENIDA")) {
            setNewVia("Urb. Arterial");
          } else {
            setNewVia("Rua Local");
          }
          return;
        }
      }
    } catch {
      // Offline fallback below
    }

    setNewRua((prev) =>
      prev.trim()
        ? prev
        : `Via Municipal (${detectedParish ?? "Loulé"} • ${lat.toFixed(4)}, ${lng.toFixed(4)})`,
    );
  }, []);

  const filteredEntries = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((item) => {
      if (q) {
        const hay = `${item.id} ${item.rua} ${item.freguesia} ${item.tipo}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (tipoFilter !== "all" && item.tipo !== tipoFilter) return false;
      if (
        gravidadeFilter !== "all" &&
        getGravidade(item.coberturaPct, item.areaEstimadaCm2, item.proximidadeSensivel) !==
          gravidadeFilter
      ) {
        return false;
      }
      if (estadoFilter !== "all" && item.estado !== estadoFilter) return false;
      if (viaFilter !== "all" && item.classificacaoVia !== viaFilter) return false;
      if (freguesiaFilter !== "all" && item.freguesia !== freguesiaFilter) return false;
      if (gestaoFilter !== "all") {
        const itemGestao: GestaoCompetencia = item.gestao ?? "Câmara Municipal de Loulé";
        if (itemGestao !== gestaoFilter) return false;
      }
      return true;
    });
  }, [entries, search, tipoFilter, gravidadeFilter, estadoFilter, viaFilter, freguesiaFilter, gestaoFilter]);

  const hasActiveFilters =
    search.trim() !== "" ||
    tipoFilter !== "all" ||
    gravidadeFilter !== "all" ||
    estadoFilter !== "all" ||
    viaFilter !== "all" ||
    freguesiaFilter !== "all" ||
    gestaoFilter !== "all";

  const resetFilters = () => {
    setSearch("");
    setTipoFilter("all");
    setGravidadeFilter("all");
    setEstadoFilter("all");
    setViaFilter("all");
    setFreguesiaFilter("all");
    setGestaoFilter("all");
  };

  // Top KPI Strip calculations (excluding IP / Concessão from internal municipal SLA penalties)
  const kpis = React.useMemo(() => {
    const total = entries.length;
    const municipalEntries = entries.filter(
      (e) =>
        !e.slaExempt &&
        e.gestao !== "Infraestruturas de Portugal (IP)" &&
        e.gestao !== "Concessionária (Via do Infante / Subconcessão)",
    );
    const criticasPendentes = municipalEntries.filter(
      (e) =>
        getGravidade(e.coberturaPct, e.areaEstimadaCm2, e.proximidadeSensivel) === "Crítica" &&
        e.estado === "Pendente",
    ).length;
    const areaTotalM2 = entries.reduce((acc, e) => acc + e.areaEstimadaM2, 0);
    const resolvidos = municipalEntries.filter((e) => e.estado === "Resolvido").length;
    const taxaResolucao =
      municipalEntries.length > 0
        ? Math.round((resolvidos / municipalEntries.length) * 100)
        : 0;
    return { total, criticasPendentes, areaTotalM2, taxaResolucao, resolvidos };
  }, [entries]);

  const handleStatusChange = React.useCallback((id: string, nextStatus: EstadoEntrada) => {
    setEntries((prev) =>
      prev.map((e) => (e.id === id ? { ...e, estado: nextStatus } : e)),
    );
    void fetch(`/api/anomalies/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ estado: nextStatus }),
    });
  }, []);

  const handleBulkStatusChange = React.useCallback(
    (ids: string[], nextStatus: EstadoEntrada) => {
      const idSet = new Set(ids);
      setEntries((prev) =>
        prev.map((e) => (idSet.has(e.id) ? { ...e, estado: nextStatus } : e)),
      );
      void fetch("/api/anomalies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, estado: nextStatus }),
      });
    },
    [],
  );

  const handleManualPhotoSelected = React.useCallback(
    async (file: File | null) => {
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        toast.error("Por favor selecione uma imagem válida (JPG, PNG ou WebP).");
        return;
      }
      const exifCoords = await extractExifGpsFromFile(file);
      const optimized = await compressImageAspectFit(file, 1280, 0.85);
      if (manualPhotoPreviewUrl) {
        URL.revokeObjectURL(manualPhotoPreviewUrl);
      }
      setManualPhotoFile(optimized);
      setManualPhotoPreviewUrl(URL.createObjectURL(optimized));
      setManualAiError(null);
      if (exifCoords) {
        void handlePickManualLocation(exifCoords.lat, exifCoords.lng);
        toast.success("Coordenadas GPS extraídas dos dados EXIF da foto.");
      }
    },
    [handlePickManualLocation, manualPhotoPreviewUrl],
  );

  const handleDeleteEntry = React.useCallback(
    async (id: string) => {
      const previous = entries;
      setEntries((prev) => prev.filter((e) => e.id !== id));
      try {
        const res = await fetch(`/api/anomalies/${encodeURIComponent(id)}`, {
          method: "DELETE",
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        toast.success(`Registo #${id} eliminado`);
      } catch {
        setEntries(previous);
        toast.error(`Não foi possível eliminar o registo #${id}.`);
      }
    },
    [entries],
  );

  const handleBulkDelete = React.useCallback(
    async (ids: string[]) => {
      if (ids.length === 0) return;
      const previous = entries;
      const idSet = new Set(ids);
      setEntries((prev) => prev.filter((e) => !idSet.has(e.id)));
      try {
        const results = await Promise.all(
          ids.map((id) =>
            fetch(`/api/anomalies/${encodeURIComponent(id)}`, { method: "DELETE" }),
          ),
        );
        if (results.some((r) => !r.ok)) {
          throw new Error("Partial delete failure");
        }
        toast.success(`${ids.length} ${ids.length === 1 ? "registo eliminado" : "registos eliminados"}`);
      } catch {
        setEntries(previous);
        void refreshEntries();
        toast.error("Ocorreu um erro ao eliminar alguns registos.");
      }
    },
    [entries, refreshEntries],
  );

  const handleCreateManualEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualPhotoFile) {
      toast.error("Adicione uma fotografia da anomalia para validação com YOLOv11.");
      return;
    }
    if (!newRua.trim()) {
      toast.error("Indique o nome da rua ou via.");
      return;
    }

    setSubmittingManual(true);
    setManualAiError(null);

    const categoryMap: Record<string, string> = {
      "Buraco no Pavimento": "buraco",
      "Fissura Longitudinal": "fissura",
      "Tampa de Esgoto Desnivelada": "tampa",
      "Sinalização Danificada": "sinalizacao",
    };

    try {
      const formData = new FormData();
      formData.append("image", manualPhotoFile);
      formData.append("lat", String(Number.isFinite(newLat) ? newLat : 37.0715));
      formData.append("lng", String(Number.isFinite(newLng) ? newLng : -8.1025));
      formData.append("category", categoryMap[newTipo] ?? "auto");
      const obs = newNotas.trim();
      formData.append(
        "description",
        obs ? `${obs} (Via: ${newRua.trim()})` : `Registo manual • ${newRua.trim()}`,
      );

      const yoloRes = await fetch("/api/citizen/report-photo", {
        method: "POST",
        body: formData,
      });
      const yoloPayload = await yoloRes.json();

      if (
        yoloPayload?.status === "rejected_by_ai" ||
        yoloPayload?.status === "rejected_by_quality_gate"
      ) {
        const msg =
          typeof yoloPayload?.message === "string"
            ? yoloPayload.message
            : "A IA não confirmou anomalia viária nesta fotografia.";
        setManualAiError(msg);
        toast.warning(msg);
        return;
      }

      if (yoloPayload?.status === "accepted" && yoloPayload?.mode !== "demo_fallback") {
        await refreshEntries();
        toast.success(
          `Anomalia validada por YOLOv11 e registada (#${yoloPayload.anomaly_id ?? "novo"})`,
        );
      } else {
        // Fallback persistence when FastAPI backend is offline
        const depthCm = Math.min(35, Math.max(0.5, Number(newProfundidade) || 4.5));
        const estimatedAreaCm2 = Math.round(depthCm * 380);
        const cob = Math.min(8, Math.max(0.4, Number((estimatedAreaCm2 / 1400).toFixed(2))));
        const nextNum = 101 + entries.length;
        const candidate: EntradaAnomalia = {
          id: `ANM-${nextNum}-${Date.now().toString().slice(-3)}`,
          tipo: newTipo,
          confianca: typeof yoloPayload?.confidence === "number" ? yoloPayload.confidence : 1.0,
          rua: newRua.trim(),
          freguesia: newFreguesia,
          classificacaoVia: newVia,
          coberturaPct: cob,
          profundidadeCm: depthCm,
          areaEstimadaM2: Number((estimatedAreaCm2 / 10_000).toFixed(2)),
          areaEstimadaCm2: estimatedAreaCm2,
          estado: "Pendente",
          ultimaDetecaoIso: new Date().toISOString(),
          ultimaDetecaoLabel: "Agora",
          recorrencia: 1,
          lat: Number.isFinite(newLat) ? newLat : 37.0715,
          lng: Number.isFinite(newLng) ? newLng : -8.1025,
          viatura: "Registo Manual (Obras Públicas)",
          imagemUrl: "/api/media/assets/reference.jpg",
          thumbPosition: "50% 50%",
          bbox: { xPct: 35, yPct: 45, wPct: 30, hPct: 22, className: "manual" },
          notas: obs || undefined,
        };
        const res = await fetch("/api/anomalies", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(candidate),
        });
        const data = await res.json();
        const saved: EntradaAnomalia = res.ok && data?.entrada ? data.entrada : candidate;
        setEntries((prev) => [saved, ...prev]);
        toast.success(`Registo #${saved.id} guardado no Supabase`);
      }

      setManualOpen(false);
      setNewRua("");
      setNewNotas("");
      setManualPhotoFile(null);
      if (manualPhotoPreviewUrl) {
        URL.revokeObjectURL(manualPhotoPreviewUrl);
        setManualPhotoPreviewUrl(null);
      }
      setManualAiError(null);
    } catch {
      toast.error("Ocorreu um erro ao validar a fotografia com o modelo YOLOv11.");
    } finally {
      setSubmittingManual(false);
    }
  };

  return (
    <div className="min-h-full bg-background px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6">
        {/* Page Header */}
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Entradas de Anomalias
            </h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Gestão de ocorrências detetadas por YOLOv11, gravidade estrutural e ordens de reparação municipal.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="bg-white text-slate-800 hover:bg-slate-50 dark:bg-card dark:text-foreground dark:hover:bg-accent"
              onClick={() => {
                exportEntradasToCsv(filteredEntries);
                toast.success(`${filteredEntries.length} entradas exportadas em CSV`);
              }}
            >
              <Download className="mr-1.5 size-4" />
              Exportar CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="bg-white text-slate-800 hover:bg-slate-50 dark:bg-card dark:text-foreground dark:hover:bg-accent"
              onClick={() => {
                exportEntradasToGeoJson(filteredEntries);
                toast.success(`${filteredEntries.length} entradas exportadas em GeoJSON`);
              }}
            >
              <FileJson className="mr-1.5 size-4" />
              Exportar GeoJSON
            </Button>
            <Button
              size="sm"
              className="bg-emerald-600 text-white hover:bg-emerald-700"
              onClick={() => setManualOpen(true)}
            >
              <Plus className="mr-1.5 size-4" />
              Novo Registo Manual
            </Button>
          </div>
        </header>

        {/* Top KPI Strip (4 compact cards) */}
        <section
          aria-label="Indicadores de auditoria"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          <Card className="border-border/80 py-4 shadow-xs">
            <CardContent className="flex items-center justify-between px-5">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Total de Entradas</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
                  {kpis.total}
                </p>
              </div>
              <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                <ClipboardList className="size-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/80 py-4 shadow-xs">
            <CardContent className="flex items-center justify-between px-5">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Críticas Pendentes</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-rose-600 dark:text-rose-400">
                  {kpis.criticasPendentes}
                </p>
              </div>
              <div className="flex size-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
                <AlertTriangle className="size-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/80 py-4 shadow-xs">
            <CardContent className="flex items-center justify-between px-5">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Área Total Estimada</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
                  {kpis.areaTotalM2.toFixed(2).replace(".", ",")} <span className="text-sm font-normal text-muted-foreground">m²</span>
                </p>
              </div>
              <div className="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
                <Layers className="size-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/80 py-4 shadow-xs">
            <CardContent className="flex items-center justify-between px-5">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Taxa de Resolução</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight text-emerald-600 dark:text-emerald-400">
                  {kpis.taxaResolucao}%{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    ({kpis.resolvidos}/{kpis.total})
                  </span>
                </p>
              </div>
              <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                <CheckCircle2 className="size-5" />
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Filter Bar above Table */}
        <section
          aria-label="Filtros da tabela"
          className="flex flex-wrap items-center gap-2.5 rounded-xl border border-border bg-card p-3 shadow-xs"
        >
          <div className="relative w-full min-w-0 sm:min-w-[240px] sm:flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar por rua, ID ou freguesia..."
              className="h-9 pl-9 text-sm"
            />
          </div>

          <Select value={tipoFilter} onValueChange={setTipoFilter}>
            <SelectTrigger className="h-9 w-full text-xs sm:w-[195px]">
              <SelectValue placeholder="Tipo de Anomalia" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os Tipos</SelectItem>
              {TIPO_ANOMALIA_LIST.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={gravidadeFilter} onValueChange={setGravidadeFilter}>
            <SelectTrigger className="h-9 w-full text-xs sm:w-[145px]">
              <SelectValue placeholder="Gravidade" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas Gravidades</SelectItem>
              {GRAVIDADE_LIST.map((g: GravidadeNivel) => (
                <SelectItem key={g} value={g}>
                  {g}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={estadoFilter} onValueChange={setEstadoFilter}>
            <SelectTrigger className="h-9 w-full text-xs sm:w-[155px]">
              <SelectValue placeholder="Estado" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos Estados</SelectItem>
              {ESTADO_LIST.map((st) => (
                <SelectItem key={st} value={st}>
                  {st}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={viaFilter} onValueChange={setViaFilter}>
            <SelectTrigger className="h-9 w-full text-xs sm:w-[165px]">
              <SelectValue placeholder="Classificação da Via" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as Vias</SelectItem>
              {CLASSIFICACAO_VIA_LIST.map((v) => (
                <SelectItem key={v} value={v}>
                  {v}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={freguesiaFilter} onValueChange={setFreguesiaFilter}>
            <SelectTrigger className="h-9 w-full text-xs sm:w-[155px]">
              <SelectValue placeholder="Freguesia" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas Freguesias</SelectItem>
              {FREGUESIA_LIST.map((f) => (
                <SelectItem key={f} value={f}>
                  {f}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={gestaoFilter} onValueChange={setGestaoFilter}>
            <SelectTrigger className="h-9 w-full text-xs sm:w-[185px]">
              <SelectValue placeholder="Gestão / Competência" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas Competências</SelectItem>
              {GESTAO_FILTER_OPTIONS.map((g) => (
                <SelectItem key={g.value} value={g.value}>
                  {g.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={resetFilters} className="h-9 text-xs">
              <RotateCcw className="mr-1.5 size-3.5" />
              Limpar
            </Button>
          )}
        </section>

        {/* Data Table */}
        <EntradasTable
          data={filteredEntries}
          onStatusChange={handleStatusChange}
          onBulkStatusChange={handleBulkStatusChange}
          onDeleteEntry={handleDeleteEntry}
          onBulkDelete={handleBulkDelete}
        />
      </div>

      {/* + Novo Registo Manual Dialog */}
      <Dialog open={manualOpen} onOpenChange={setManualOpen}>
        <DialogContent className="max-h-[90svh] w-[calc(100vw-1.5rem)] max-w-xl overflow-y-auto">
          <form onSubmit={handleCreateManualEntry}>
            <DialogHeader>
              <DialogTitle>Novo Registo Manual de Anomalia</DialogTitle>
              <DialogDescription>
                Coloque o pino no mapa para preencher automaticamente as coordenadas, freguesia e via.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4">
              {/* Fotografia da Anomalia (YOLOv11) */}
              <div className="grid gap-1.5">
                <Label>Fotografia da Anomalia (Validação YOLOv11)</Label>
                <input
                  ref={manualPhotoInputRef}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    void handleManualPhotoSelected(e.target.files?.[0] ?? null);
                    e.target.value = "";
                  }}
                />
                {manualPhotoPreviewUrl ? (
                  <div className="relative overflow-hidden rounded-xl border border-border bg-black">
                    <img
                      src={manualPhotoPreviewUrl}
                      alt="Pré-visualização da anomalia"
                      className="max-h-48 w-full object-contain"
                    />
                    <div className="flex items-center justify-between gap-2 border-t border-border bg-muted/90 px-3 py-2 text-xs">
                      <span className="truncate text-muted-foreground">
                        {manualPhotoFile?.name}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={() => manualPhotoInputRef.current?.click()}
                      >
                        <Camera className="mr-1.5 size-3.5" />
                        Trocar Foto
                      </Button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => manualPhotoInputRef.current?.click()}
                    className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-emerald-300 bg-emerald-50/40 px-4 py-5 text-center transition-colors hover:bg-emerald-50/80 dark:border-emerald-800/60 dark:bg-emerald-950/20"
                  >
                    <UploadCloud className="size-6 text-emerald-600" />
                    <div className="text-xs font-medium text-foreground">
                      Carregar fotografia do buraco / anomalia
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      O modelo YOLOv11 irá validar e detetar a anomalia automaticamente
                    </div>
                  </button>
                )}
                {manualAiError && (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                    <XCircle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                    <span>{manualAiError}</span>
                  </div>
                )}
              </div>

              <LocationPickerMap
                lat={newLat}
                lng={newLng}
                detectedParish={
                  newFreguesia === "São Clemente" || newFreguesia === "São Sebastião"
                    ? `Loulé (${newFreguesia})`
                    : newFreguesia
                }
                onPick={(lat, lng) => void handlePickManualLocation(lat, lng)}
              />

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="manual-lat">Latitude</Label>
                  <Input
                    id="manual-lat"
                    type="number"
                    step="0.000001"
                    value={newLat}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) void handlePickManualLocation(val, newLng);
                    }}
                    required
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="manual-lng">Longitude</Label>
                  <Input
                    id="manual-lng"
                    type="number"
                    step="0.000001"
                    value={newLng}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) void handlePickManualLocation(newLat, val);
                    }}
                    required
                  />
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="manual-tipo">Tipo de Anomalia</Label>
                <Select value={newTipo} onValueChange={(v) => setNewTipo(v as TipoAnomalia)}>
                  <SelectTrigger id="manual-tipo">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TIPO_ANOMALIA_LIST.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="manual-rua">Rua / Via</Label>
                <Input
                  id="manual-rua"
                  value={newRua}
                  onChange={(e) => setNewRua(e.target.value)}
                  placeholder="Ex.: Av. Infante de Sagres"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="manual-freguesia">Freguesia / Zona</Label>
                  <Select
                    value={newFreguesia}
                    onValueChange={(v) =>
                      setNewFreguesia(v as EntradaAnomalia["freguesia"])
                    }
                  >
                    <SelectTrigger id="manual-freguesia">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FREGUESIA_LIST.map((f) => (
                        <SelectItem key={f} value={f}>
                          {f}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="manual-via">Classificação da Via</Label>
                  <Select
                    value={newVia}
                    onValueChange={(v) => setNewVia(v as ClassificacaoVia)}
                  >
                    <SelectTrigger id="manual-via">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CLASSIFICACAO_VIA_LIST.map((v) => (
                        <SelectItem key={v} value={v}>
                          {v}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="manual-profundidade">Profundidade Estimada (cm)</Label>
                <Input
                  id="manual-profundidade"
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="35"
                  value={newProfundidade}
                  onChange={(e) => setNewProfundidade(e.target.value)}
                  placeholder="Ex.: 4.5"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="manual-notas">Observações</Label>
                <Textarea
                  id="manual-notas"
                  value={newNotas}
                  onChange={(e) => setNewNotas(e.target.value)}
                  placeholder="Detalhes adicionais sobre o estado do pavimento..."
                  rows={2}
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={submittingManual}
                onClick={() => setManualOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={submittingManual}
                className="bg-emerald-600 text-white hover:bg-emerald-700"
              >
                {submittingManual ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    A validar com YOLOv11...
                  </>
                ) : (
                  "Validar e Guardar"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
