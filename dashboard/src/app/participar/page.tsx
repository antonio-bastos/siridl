"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileVideo,
  Info,
  Loader2,
  MapPin,
  Navigation,
  Route,
  Sparkles,
  UploadCloud,
  Video,
  XCircle,
} from "lucide-react";

import { PinDropperMap } from "@/components/participar/pin-dropper-map";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { extractExifGpsFromFile } from "@/lib/exif-gps";
import { compressImageAspectFit } from "@/lib/image-resize";

type PortalTab = "photo" | "video";

interface NearbySensitivePoi {
  name: string;
  label_pt: string;
  zone_type: string;
  distance_m: number;
}

interface PhotoValidationResponse {
  status: "accepted" | "rejected_by_ai" | "rejected_by_quality_gate" | "error";
  reason?: string | null;
  message: string;
  detail?: string;
  anomaly_id?: string;
  anomaly_type?: string;
  confidence?: number;
  max_confidence?: number;
  sharpness_score?: number;
  base_severity?: "Baixa" | "Média" | "Crítica";
  severity?: "Baixa" | "Média" | "Crítica";
  proximity_boost?: boolean;
  nearby_poi?: NearbySensitivePoi | null;
  street_name?: string;
  parish?: string;
  road_class?: string;
  snapped?: boolean;
  snap_distance_m?: number;
  deduplicated?: boolean;
  times_detected?: number;
  lat?: number;
  lng?: number;
  mode?: string;
}

interface VideoJobResponse {
  status: string;
  job_id: string;
  message: string;
  has_gpx?: boolean;
  mode?: string;
}

const LOULE_DEFAULT_COORDS = {
  lat: 37.1364,
  lng: -8.0205,
};

const CATEGORIES = [
  { value: "auto", label: "Deixar a IA Detetar (Recomendado)" },
  { value: "buraco", label: "Buraco no Pavimento" },
  { value: "fissura", label: "Fissura Longitudinal" },
  { value: "tampa", label: "Tampa de Esgoto Desnivelada" },
  { value: "sinalizacao", label: "Sinalização Danificada" },
];

export default function ParticiparPage() {
  const [activeTab, setActiveTab] = useState<PortalTab>("photo");

  // Tab 1: Photo + GPS state
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [coords, setCoords] = useState(LOULE_DEFAULT_COORDS);
  const [gpsSource, setGpsSource] = useState<"default" | "exif" | "browser" | "manual">("default");
  const [locatingGps, setLocatingGps] = useState(false);
  const [category, setCategory] = useState("auto");
  const [description, setDescription] = useState("");
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
  const [photoStage, setPhotoStage] = useState<"idle" | "validating" | "done">("idle");
  const [photoResult, setPhotoResult] = useState<PhotoValidationResponse | null>(null);

  // Tab 2: Video + GPX state
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [gpxFile, setGpxFile] = useState<File | null>(null);
  const [guideOpen, setGuideOpen] = useState(true);
  const [submittingVideo, setSubmittingVideo] = useState(false);
  const [videoResult, setVideoResult] = useState<VideoJobResponse | null>(null);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
    };
  }, [photoPreviewUrl]);

  const requestBrowserGeolocation = useCallback((silent = false) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      if (!silent) {
        toast.error("O seu navegador não suporta geolocalização.");
      }
      return;
    }

    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          lat: Number(position.coords.latitude.toFixed(6)),
          lng: Number(position.coords.longitude.toFixed(6)),
        });
        setGpsSource("browser");
        setLocatingGps(false);
        if (!silent) {
          toast.success("Localização GPS obtida com precisão.");
        }
      },
      () => {
        setLocatingGps(false);
        if (!silent) {
          toast.info(
            "Não foi possível obter o GPS automático. Ajuste o pino diretamente no mapa.",
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  }, []);

  const handlePhotoSelected = useCallback(
    async (file: File | null) => {
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        toast.error("Por favor selecione uma imagem válida (JPG, PNG ou WebP).");
        return;
      }

      // Extract EXIF GPS from the original file before canvas compression strips metadata
      const exifCoords = await extractExifGpsFromFile(file);
      const optimizedFile = await compressImageAspectFit(file, 1280, 0.85);

      if (photoPreviewUrl) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
      setPhotoFile(optimizedFile);
      setPhotoPreviewUrl(URL.createObjectURL(optimizedFile));
      setPhotoResult(null);
      setPhotoStage("idle");

      if (exifCoords) {
        setCoords(exifCoords);
        setGpsSource("exif");
        toast.success("Coordenadas GPS extraídas automaticamente dos dados EXIF da foto.");
      } else {
        requestBrowserGeolocation(true);
      }
    },
    [photoPreviewUrl, requestBrowserGeolocation],
  );

  const handleSubmitPhoto = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!photoFile) {
      toast.error("Adicione ou capture uma fotografia da anomalia primeiro.");
      return;
    }

    setPhotoStage("validating");
    setPhotoResult(null);

    try {
      const formData = new FormData();
      formData.append("image", photoFile);
      formData.append("lat", String(coords.lat));
      formData.append("lng", String(coords.lng));
      formData.append("category", category);
      if (description.trim()) {
        formData.append("description", description.trim());
      }

      const response = await fetch("/api/citizen/report-photo", {
        method: "POST",
        body: formData,
      });

      const payload: PhotoValidationResponse = await response.json();
      if (!response.ok || payload.status === "error") {
        const errorMsg =
          payload.message || payload.detail || "Não foi possível submeter a participação.";
        setPhotoResult({ status: "error", message: errorMsg });
        setPhotoStage("done");
        toast.error(errorMsg);
        return;
      }

      setPhotoResult(payload);
      setPhotoStage("done");

      if (payload.status === "accepted") {
        if (typeof payload.lat === "number" && typeof payload.lng === "number") {
          setCoords({ lat: payload.lat, lng: payload.lng });
        }
        toast.success("Participação registada e validada pela IA!");
      } else {
        toast.warning("A IA não confirmou anomalia viária nesta imagem.");
      }
    } catch {
      setPhotoStage("idle");
      toast.error("Ocorreu um erro ao comunicar com o servidor de validação.");
    }
  };

  const handleSubmitVideo = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!videoFile) {
      toast.error("Selecione um ficheiro de vídeo (.mp4) para enviar.");
      return;
    }

    setSubmittingVideo(true);
    setVideoResult(null);

    try {
      const formData = new FormData();
      formData.append("video", videoFile);
      if (gpxFile) {
        formData.append("gpx_file", gpxFile);
      }

      const response = await fetch("/api/citizen/process-video", {
        method: "POST",
        body: formData,
      });
      const payload: VideoJobResponse = await response.json();
      setVideoResult(payload);
      toast.success("Percurso enviado para análise assíncrona!");
    } catch {
      toast.error("Erro ao enviar o vídeo do percurso.");
    } finally {
      setSubmittingVideo(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* Intro Banner */}
      <section className="flex flex-col gap-1.5 rounded-2xl border border-border/80 bg-card/90 p-5 shadow-xs">
        <h2 className="text-base font-semibold tracking-tight text-foreground">
          Participação Cidadã
        </h2>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Comunique anomalias na via pública com validação automática por imagem ou submeta gravações
          de percurso com localização GPS.
        </p>
      </section>

      {/* Two-Tab Navigation */}
      <SegmentedControl
        value={activeTab}
        onChange={(v) => setActiveTab(v as PortalTab)}
        className="h-11 rounded-2xl p-1"
        options={[
          {
            value: "photo",
            label: "Reporte Rápido (Foto + GPS)",
            shortLabel: "Foto + GPS",
            icon: <Camera className="size-4" />,
          },
          {
            value: "video",
            label: "Gravação de Percurso (MP4 + GPX)",
            shortLabel: "Vídeo + GPX",
            icon: <Route className="size-4" />,
          },
        ]}
      />

      {/* TAB 1: REPORTE RÁPIDO */}
      {activeTab === "photo" ? (
        <form onSubmit={handleSubmitPhoto} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left column: Photo Upload & Form fields */}
          <div className="flex flex-col gap-5 lg:col-span-6">
            <section className="rounded-2xl border border-border/80 bg-card p-5 shadow-xs">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
                <Camera className="size-4 text-primary" />
                1. Fotografia da Anomalia
              </h2>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingPhoto(true);
                }}
                onDragLeave={() => setIsDraggingPhoto(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingPhoto(false);
                  const dropped = e.dataTransfer.files?.[0] ?? null;
                  void handlePhotoSelected(dropped);
                }}
                className={`relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
                  isDraggingPhoto
                    ? "border-primary bg-primary/10"
                    : "border-border bg-muted/40 hover:border-primary/50"
                }`}
              >
                {photoPreviewUrl ? (
                  <div className="w-full space-y-3">
                    <img
                      src={photoPreviewUrl}
                      alt="Pré-visualização da anomalia reportada"
                      className="h-52 w-full rounded-lg object-cover shadow-xs"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="truncate font-medium text-foreground">
                        {photoFile?.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => galleryInputRef.current?.click()}
                        className="cursor-pointer font-semibold text-primary hover:underline"
                      >
                        Trocar fotografia
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 py-4">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <UploadCloud className="size-6" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        Arraste uma fotografia para aqui ou use a câmara
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        As coordenadas GPS da fotografia são lidas automaticamente quando disponíveis.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => cameraInputRef.current?.click()}
                        className="gap-1.5 rounded-xl"
                      >
                        <Camera className="size-3.5" />
                        Tirar Foto (Câmara)
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => galleryInputRef.current?.click()}
                        className="rounded-xl"
                      >
                        Escolher Ficheiro
                      </Button>
                    </div>
                  </div>
                )}

                {/* Mobile rear camera capture input */}
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => void handlePhotoSelected(e.target.files?.[0] ?? null)}
                />
                <input
                  ref={galleryInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handlePhotoSelected(e.target.files?.[0] ?? null)}
                />
              </div>

              <div className="mt-4 space-y-3">
                <div>
                  <label
                    htmlFor="citizen-category"
                    className="mb-1 block text-xs font-semibold text-foreground"
                  >
                    Tipo de Anomalia (Opcional)
                  </label>
                  <select
                    id="citizen-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="h-9 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    {CATEGORIES.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="citizen-description"
                    className="mb-1 block text-xs font-semibold text-foreground"
                  >
                    Observações / Ponto de Referência (Opcional)
                  </label>
                  <textarea
                    id="citizen-description"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Ex.: Junto à passadeira em frente ao nº 42, sentido Quarteira..."
                    className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  />
                </div>
              </div>
            </section>
          </div>

          {/* Right column: GPS Pin-dropper & AI Validation Feedback */}
          <div className="flex flex-col gap-5 lg:col-span-6">
            <section className="rounded-2xl border border-border/80 bg-card p-5 shadow-xs">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <MapPin className="size-4 text-primary" />
                  2. Localização Exata na Via
                </h2>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => requestBrowserGeolocation(false)}
                  disabled={locatingGps}
                  className="h-8 gap-1.5 rounded-lg text-xs"
                >
                  {locatingGps ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Navigation className="size-3.5 text-primary" />
                  )}
                  Usar GPS Atual
                </Button>
              </div>

              <PinDropperMap
                lat={coords.lat}
                lng={coords.lng}
                onChange={(lat, lng) => {
                  setCoords({ lat, lng });
                  setGpsSource("manual");
                }}
              />

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                <span className="font-mono font-medium text-foreground tabular-nums">
                  {coords.lat.toFixed(6)}, {coords.lng.toFixed(6)}
                </span>
                <span className="rounded-full border border-border bg-background px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                  {gpsSource === "exif" && "Origem: GPS da fotografia"}
                  {gpsSource === "browser" && "Origem: GPS do dispositivo"}
                  {gpsSource === "manual" && "Origem: Pino ajustado no mapa"}
                  {gpsSource === "default" && "Centro de Loulé (ajuste o pino)"}
                </span>
              </div>
            </section>

            {/* Submit & Real-Time AI Validation Feedback */}
            <section className="rounded-2xl border border-border/80 bg-card p-5 shadow-xs">
              <Button
                type="submit"
                size="lg"
                disabled={photoStage === "validating"}
                className="w-full gap-2 rounded-xl"
              >
                {photoStage === "validating" ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    A validar imagem...
                  </>
                ) : (
                  <>
                    <Sparkles className="size-4" />
                    Submeter e Validar com IA
                  </>
                )}
              </Button>
              {!photoFile && !photoResult && (
                <p className="mt-2 text-center text-xs text-muted-foreground">
                  Selecione ou tire uma fotografia da anomalia antes de submeter.
                </p>
              )}

              {photoResult && photoResult.status === "accepted" && (
                <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-900 dark:text-emerald-200">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{photoResult.message}</span>
                        {photoResult.anomaly_id && (
                          <span className="rounded-md border border-emerald-500/30 bg-background/80 px-2 py-0.5 font-mono text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                            #{photoResult.anomaly_id}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2 text-xs">
                        <span>Estado: Pendente de revisão municipal</span>
                        {typeof photoResult.sharpness_score === "number" && (
                          <span className="rounded-md border border-emerald-500/25 bg-background/80 px-2 py-0.5 font-mono text-muted-foreground">
                            Nitidez: {photoResult.sharpness_score.toFixed(0)}
                          </span>
                        )}
                        {photoResult.street_name && (
                          <span className="rounded-md border border-emerald-500/25 bg-background/80 px-2 py-0.5 font-semibold text-foreground">
                            {photoResult.street_name}
                            {photoResult.road_class ? ` • ${photoResult.road_class}` : ""}
                            {photoResult.snapped && typeof photoResult.snap_distance_m === "number"
                              ? ` (associado à via ±${photoResult.snap_distance_m}m)`
                              : ""}
                          </span>
                        )}
                        {photoResult.deduplicated && (
                          <span>
                            • Agrupado a ocorrência existente ({photoResult.times_detected}x reportada)
                          </span>
                        )}
                      </div>
                      {photoResult.proximity_boost && photoResult.nearby_poi && (
                        <div className="mt-1 inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-900 dark:text-amber-200">
                          <AlertTriangle className="size-3.5 text-amber-600 dark:text-amber-400" />
                          <span>
                            Prioridade agravada (+1 nível): a {photoResult.nearby_poi.distance_m}m de{" "}
                            {photoResult.nearby_poi.label_pt} ({photoResult.nearby_poi.name})
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {photoResult && photoResult.status === "error" && (
                <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-900 dark:text-rose-200">
                  <div className="flex items-start gap-2.5">
                    <XCircle className="mt-0.5 size-5 shrink-0 text-rose-600 dark:text-rose-400" />
                    <div className="space-y-1">
                      <p className="font-semibold">Erro ao submeter participação</p>
                      <p className="text-xs leading-relaxed opacity-90">
                        {photoResult.message}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {photoResult &&
                (photoResult.status === "rejected_by_ai" ||
                  photoResult.status === "rejected_by_quality_gate") && (
                <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200">
                  <div className="flex items-start gap-2.5">
                    <XCircle className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" />
                    <div className="space-y-1">
                      <p className="font-semibold">
                        {photoResult.status === "rejected_by_quality_gate"
                          ? "Fotografia descartada pelo controlo de qualidade ótica"
                          : "Nenhuma anomalia confirmada pela IA"}
                      </p>
                      <p className="text-xs leading-relaxed opacity-90">
                        {photoResult.message}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </section>
          </div>
        </form>
      ) : (
        /* TAB 2: GRAVAÇÃO DE PERCURSO (VÍDEO MP4 + GPX) */
        <div className="flex flex-col gap-6">
          {/* Collapsible Recording Guide */}
          <section className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-xs">
            <button
              type="button"
              aria-expanded={guideOpen}
              onClick={() => setGuideOpen((prev) => !prev)}
              className="flex w-full cursor-pointer items-center justify-between gap-3 bg-primary/5 px-5 py-4 text-left transition-colors hover:bg-primary/10"
            >
              <div className="flex items-center gap-2.5">
                <Info className="size-5 shrink-0 text-primary" />
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Guia de Gravação Otimizada (telemóvel no tablier)
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Recomendações técnicas para máxima precisão na deteção em movimento
                  </p>
                </div>
              </div>
              {guideOpen ? (
                <ChevronUp className="size-4 shrink-0 text-muted-foreground" />
              ) : (
                <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
              )}
            </button>

            {guideOpen && (
              <div className="grid grid-cols-1 gap-4 border-t border-border/70 p-5 md:grid-cols-3">
                <div className="rounded-xl border border-border/70 bg-muted/40 p-4">
                  <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-primary">
                    1. Lente Principal 1x
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Utilize sempre a <strong className="text-foreground">Lente Principal 1x</strong>. Evite a grande-angular{" "}
                    <code className="rounded bg-muted px-1 py-0.5 text-foreground">0.6x</code>, pois distorce fissuras e
                    buracos nas margens da imagem.
                  </p>
                </div>
                <div className="rounded-xl border border-border/70 bg-muted/40 p-4">
                  <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-primary">
                    2. Resolução 1080p @ 30 FPS
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Grave a <strong className="text-foreground">1080p @ 30 FPS</strong>. Reduz o tamanho do ficheiro para envio
                    rápido mantendo detalhe nítido do asfalto.
                  </p>
                </div>
                <div className="rounded-xl border border-border/70 bg-muted/40 p-4">
                  <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-primary">
                    3. Modo Vídeo Pro (1/250s – 1/500s)
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Bloqueie o <strong className="text-foreground">Foco e Exposição</strong> no pavimento e defina
                    o obturador entre <strong className="text-foreground">1/250s – 1/500s</strong> para evitar{" "}
                    desfoque de movimento a 50 km/h.
                  </p>
                </div>
              </div>
            )}
          </section>

          {/* Video + GPX Upload Form */}
          <form
            onSubmit={handleSubmitVideo}
            className="grid grid-cols-1 gap-6 rounded-2xl border border-border/80 bg-card p-5 shadow-xs md:grid-cols-2"
          >
            <div className="space-y-2">
              <label
                htmlFor="video-upload"
                className="block text-sm font-semibold text-foreground"
              >
                Vídeo Dashcam (.mp4) *
              </label>
              <label
                htmlFor="video-upload"
                className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-border bg-muted/40 p-6 text-center transition-colors hover:border-primary/50"
              >
                <FileVideo className="mb-2 size-8 text-primary" />
                <span className="text-sm font-medium text-foreground">
                  {videoFile ? videoFile.name : "Selecionar vídeo .mp4"}
                </span>
                <span className="mt-1 text-xs text-muted-foreground">
                  {videoFile
                    ? `${(videoFile.size / (1024 * 1024)).toFixed(1)} MB`
                    : "Amostragem automática a 6 FPS com rastreio de percurso"}
                </span>
                <input
                  id="video-upload"
                  type="file"
                  accept="video/mp4,video/quicktime,.mp4,.mov"
                  className="hidden"
                  onChange={(e) => setVideoFile(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="gpx-upload"
                className="block text-sm font-semibold text-foreground"
              >
                Telemetria GPS (.gpx) — Opcional
              </label>
              <label
                htmlFor="gpx-upload"
                className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-border bg-muted/40 p-6 text-center transition-colors hover:border-primary/50"
              >
                <Route className="mb-2 size-8 text-primary" />
                <span className="text-sm font-medium text-foreground">
                  {gpxFile ? gpxFile.name : "Selecionar ficheiro .gpx"}
                </span>
                <span className="mt-1 text-xs text-muted-foreground">
                  Sincroniza marcas temporais do vídeo e ignora paragens (&lt; 3 km/h)
                </span>
                <input
                  id="gpx-upload"
                  type="file"
                  accept=".gpx,application/gpx+xml"
                  className="hidden"
                  onChange={(e) => setGpxFile(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>

            <div className="flex flex-col gap-3 md:col-span-2">
              <div className="flex items-start gap-2 rounded-xl border border-border/60 bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" />
                <span>
                  O processamento decorre em segundo plano: os fotogramas parados em semáforos
                  (&lt; 3 km/h) são ignorados e as deteções repetidas são agrupadas automaticamente.
                </span>
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={submittingVideo}
                className="w-full gap-2 rounded-xl"
              >
                {submittingVideo ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    A enviar percurso...
                  </>
                ) : (
                  <>
                    <Video className="size-4" />
                    Enviar Vídeo para Auditoria Viária
                  </>
                )}
              </Button>
              {!videoFile && !videoResult && (
                <p className="text-center text-xs text-muted-foreground">
                  Escolha um ficheiro de vídeo .mp4 ou .mov para iniciar a análise.
                </p>
              )}

              {videoResult && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-900 dark:text-emerald-200">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 font-semibold">
                        <span>Percurso em processamento</span>
                        <span className="rounded-md border border-emerald-500/30 bg-background/80 px-2 py-0.5 font-mono text-xs text-emerald-800 dark:text-emerald-200">
                          Registo #{videoResult.job_id}
                        </span>
                      </div>
                      <p className="text-xs opacity-90">{videoResult.message}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
