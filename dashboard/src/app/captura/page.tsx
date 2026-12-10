"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowLeft,
  Camera,
  ChevronDown,
  Gauge,
  PauseCircle,
  Play,
  Radio,
  Satellite,
  SlidersHorizontal,
  Square,
  Volume2,
  WifiOff,
} from "lucide-react";

import {
  enqueueOfflineFrame,
  flushOfflineQueue,
  getOfflineQueueCount,
} from "@/lib/offline-capture-queue";

interface NearbySensitivePoi {
  name: string;
  label_pt: string;
  zone_type: string;
  distance_m: number;
}

interface MapMatchedRoad {
  snapped: boolean;
  street_name: string;
  parish: string;
  road_class: string;
  snap_distance_m: number;
}

interface StreamDetection {
  id: string;
  track_id?: number;
  label: string;
  confidence: number;
  severity: "Baixa" | "Média" | "Crítica";
  base_severity?: "Baixa" | "Média" | "Crítica";
  proximity_boost?: boolean;
  area_pct: number;
  sharpness_score?: number;
  bbox: {
    norm_x1: number;
    norm_y1: number;
    norm_x2: number;
    norm_y2: number;
  };
}

interface TelemetryRefState {
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  speedKmh: number;
  hasFix: boolean;
}

const DEVICE_ID = "s22u-fleet-01";
const MAX_CAPTURE_DIM = 1280;
const JPEG_QUALITY = 0.85;
const MIN_SPEED_KMH = 3.0;
const HIGH_SPEED_KMH = 45.0;

function haversineDistanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function selectPrimaryRearCamera(devices: MediaDeviceInfo[]): MediaDeviceInfo | null {
  const videoInputs = devices.filter((d) => d.kind === "videoinput");
  if (videoInputs.length === 0) return null;

  const rearCandidates = videoInputs.filter((d) => {
    const label = d.label.toLowerCase();
    const isFront = label.includes("front") || label.includes("selfie") || label.includes("user");
    return !isFront;
  });

  const pool = rearCandidates.length > 0 ? rearCandidates : videoInputs;
  const primaryWide = pool.find((d) => {
    const label = d.label.toLowerCase();
    const isUltrawide =
      label.includes("ultra") ||
      label.includes("0.5") ||
      label.includes("0.6") ||
      label.includes("macro");
    const isTele =
      label.includes("tele") ||
      label.includes("periscope") ||
      label.includes("3x") ||
      label.includes("10x");
    return !isUltrawide && !isTele;
  });

  return primaryWide ?? pool[0] ?? null;
}

function playCriticalChime(audioCtxRef: React.MutableRefObject<AudioContext | null>) {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new Ctx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.12);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  } catch {
    // Ignore audio errors when autoplay policy blocks sound
  }
}

export default function CapturaAoVivoPage() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const loopTimerRef = useRef<number | null>(null);
  const inFlightRef = useRef(false);
  const isAuditingRef = useRef(false);

  const telemetryRef = useRef<TelemetryRefState>({
    latitude: null,
    longitude: null,
    accuracy: null,
    speedKmh: 0,
    hasFix: false,
  });

  const [isAuditing, setIsAuditing] = useState(false);
  const [ignoreSpeedPause, setIgnoreSpeedPause] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);

  useEffect(() => {
    if (!optionsOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOptionsOpen(false);
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [optionsOpen]);
  const ignoreSpeedPauseRef = useRef(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [lensLabel, setLensLabel] = useState("1x Principal • 30 FPS");
  const [wakeLockActive, setWakeLockActive] = useState(false);

  // HUD display state updated at 1Hz / on change
  const [hudSpeedKmh, setHudSpeedKmh] = useState(0);
  const [hudAccuracyM, setHudAccuracyM] = useState<number | null>(null);
  const [hudHasFix, setHudHasFix] = useState(false);
  const [sessionDetections, setSessionDetections] = useState(0);
  const [offlineCount, setOfflineCount] = useState(0);
  const [isOnline, setIsOnline] = useState(true);
  const [lastCriticalAlert, setLastCriticalAlert] = useState<string | null>(null);
  const [nearbyPoi, setNearbyPoi] = useState<NearbySensitivePoi | null>(null);
  const [mapMatchedRoad, setMapMatchedRoad] = useState<MapMatchedRoad | null>(null);
  const seenTrackIdsRef = useRef<Set<number>>(new Set());
  const routeCodeRef = useRef<string | null>(null);
  const routeStartedAtRef = useRef<string | null>(null);
  const routePointsRef = useRef<
    { lat: number; lng: number; ts: string; speed_kmh: number; accuracy_m: number | null }[]
  >([]);
  const routeAnomalyCodesRef = useRef<Set<string>>(new Set());
  const lastRouteSyncAtRef = useRef<number>(0);
  const [lastSavedRouteCode, setLastSavedRouteCode] = useState<string | null>(null);

  const syncPatrolRoute = useCallback(async (status: "active" | "completed") => {
    const code = routeCodeRef.current;
    if (!code) return;
    lastRouteSyncAtRef.current = Date.now();
    try {
      await fetch("/api/routes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          route_code: code,
          device_id: DEVICE_ID,
          iniciada_em: routeStartedAtRef.current ?? new Date().toISOString(),
          terminada_em: status === "completed" ? new Date().toISOString() : null,
          status,
          anomaly_codes: Array.from(routeAnomalyCodesRef.current),
          points: routePointsRef.current,
        }),
      });
    } catch {
      // Non-blocking: route trace sync should never interrupt camera capture
    }
  }, []);

  const samplingFps =
    !ignoreSpeedPause && hudSpeedKmh <= MIN_SPEED_KMH ? 0 : hudSpeedKmh >= HIGH_SPEED_KMH ? 10 : 5;

  const toggleIgnoreSpeedPause = () => {
    const next = !ignoreSpeedPauseRef.current;
    ignoreSpeedPauseRef.current = next;
    setIgnoreSpeedPause(next);
  };

  const drawOverlayBoxes = useCallback((detections: StreamDetection[]) => {
    const canvas = overlayCanvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const width = video.clientWidth || window.innerWidth;
    const height = video.clientHeight || window.innerHeight;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);

    // Account for <video className="object-cover"> scaling/cropping so boxes align on any screen ratio
    const vw = video.videoWidth || width;
    const vh = video.videoHeight || height;
    const videoRatio = vw / vh;
    const viewRatio = width / height;
    let renderW = width;
    let renderH = height;
    let offsetX = 0;
    let offsetY = 0;
    if (videoRatio > viewRatio) {
      renderH = height;
      renderW = height * videoRatio;
      offsetX = (width - renderW) / 2;
    } else if (videoRatio < viewRatio) {
      renderW = width;
      renderH = width / videoRatio;
      offsetY = (height - renderH) / 2;
    }

    for (const det of detections) {
      const x1 = offsetX + det.bbox.norm_x1 * renderW;
      const y1 = offsetY + det.bbox.norm_y1 * renderH;
      const boxW = (det.bbox.norm_x2 - det.bbox.norm_x1) * renderW;
      const boxH = (det.bbox.norm_y2 - det.bbox.norm_y1) * renderH;

      const strokeColor =
        det.severity === "Crítica"
          ? "#ef4444"
          : det.severity === "Média"
            ? "#f59e0b"
            : "#10b981";

      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 3;
      ctx.strokeRect(x1, y1, boxW, boxH);

      const trackTag = det.track_id !== undefined ? `Track #${det.track_id}` : det.label;
      const areaTag = `${det.area_pct.toFixed(1)}%`;
      const boostTag = det.proximity_boost ? " • ⚡ <100m" : "";
      const tag = `${trackTag} • ${areaTag} • ${(det.confidence * 100).toFixed(0)}% (${det.severity}${boostTag})`;
      ctx.font = "600 13px system-ui, sans-serif";
      const textWidth = ctx.measureText(tag).width;
      const labelY = Math.max(24, y1);
      ctx.fillStyle = strokeColor;
      ctx.fillRect(x1, labelY - 22, textWidth + 14, 22);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(tag, x1 + 7, labelY - 7);
    }
  }, []);

  const sendFramePayload = useCallback(async (blob: Blob, telemetryJson: string) => {
    const formData = new FormData();
    formData.append("frame", blob, `frame_${Date.now()}.jpg`);
    formData.append("telemetry", telemetryJson);

    const response = await fetch("/api/stream/detect", {
      method: "POST",
      body: formData,
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return response.json();
  }, []);

  const flushPendingOffline = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    try {
      const res = await flushOfflineQueue(async (blob, telemetryJson) => {
        try {
          await sendFramePayload(blob, telemetryJson);
          return true;
        } catch {
          return false;
        }
      });
      setOfflineCount(res.remaining);
    } catch {
      // ignore IndexedDB errors
    }
  }, [sendFramePayload]);

  // Monitor online/offline status & auto-flush IndexedDB queue
  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsOnline(navigator.onLine);
    void getOfflineQueueCount().then(setOfflineCount);

    const handleOnline = () => {
      setIsOnline(true);
      void flushPendingOffline();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [flushPendingOffline]);

  // Initialize 1x rear camera + continuous focus
  const startCamera = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      const insecureHttp =
        typeof window !== "undefined" &&
        !window.isSecureContext &&
        window.location.protocol === "http:";
      setCameraError(
        insecureHttp
          ? `O navegador bloqueou a câmara e o GPS porque ${window.location.origin} usa HTTP sem TLS. Abra via HTTPS (npm run dev:https) ou use a captura nativa abaixo.`
          : "Este navegador não suporta acesso direto à câmara (navigator.mediaDevices).",
      );
      return;
    }

    try {
      setCameraError(null);
      let devices = await navigator.mediaDevices.enumerateDevices();
      let preferred = selectPrimaryRearCamera(devices);

      const initialConstraints: MediaStreamConstraints = {
        audio: false,
        video: {
          ...(preferred?.deviceId
            ? { deviceId: { exact: preferred.deviceId } }
            : { facingMode: { ideal: "environment" } }),
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 30, max: 30 },
        },
      };

      let stream = await navigator.mediaDevices.getUserMedia(initialConstraints);

      // Re-enumerate after permission grant if labels were hidden
      if (!preferred?.label) {
        devices = await navigator.mediaDevices.enumerateDevices();
        const better = selectPrimaryRearCamera(devices);
        if (better?.deviceId && better.deviceId !== preferred?.deviceId) {
          stream.getTracks().forEach((t) => t.stop());
          stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: {
              deviceId: { exact: better.deviceId },
              width: { ideal: 1920 },
              height: { ideal: 1080 },
              frameRate: { ideal: 30, max: 30 },
            },
          });
          preferred = better;
        }
      }

      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      if (track) {
        try {
          await track.applyConstraints({
            advanced: [{ focusMode: "continuous" } as unknown as MediaTrackConstraintSet],
          });
        } catch {
          try {
            await track.applyConstraints({
              advanced: [{ focusMode: "manual" } as unknown as MediaTrackConstraintSet],
            });
          } catch {
            // Focus constraints unsupported on this device
          }
        }
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setLensLabel("1x Principal • 30 FPS");
      setCameraReady(true);
    } catch {
      setCameraError(
        "Não foi possível aceder à câmara traseira. Verifique as permissões no Chrome.",
      );
      setCameraReady(false);
    }
  }, []);

  useEffect(() => {
    void startCamera();
    return () => {
      if (isAuditingRef.current) {
        void fetch("/api/stream/flush", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ device_id: DEVICE_ID }),
          keepalive: true,
        }).catch(() => {});
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (wakeLockRef.current) {
        void wakeLockRef.current.release();
      }
    };
  }, [startCamera]);

  // 1 Hz high-accuracy Geolocation watchPosition
  useEffect(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const speedMs = pos.coords.speed;
        const speedKmh =
          typeof speedMs === "number" && Number.isFinite(speedMs) && speedMs >= 0
            ? Number((speedMs * 3.6).toFixed(1))
            : 0;

        telemetryRef.current = {
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
          accuracy: Math.round(pos.coords.accuracy),
          speedKmh,
          hasFix: true,
        };

        setHudSpeedKmh(speedKmh);
        setHudAccuracyM(Math.round(pos.coords.accuracy));
        setHudHasFix(true);

        if (isAuditingRef.current) {
          const lat = telemetryRef.current.latitude;
          const lng = telemetryRef.current.longitude;
          if (lat !== null && lng !== null) {
            const pts = routePointsRef.current;
            const last = pts[pts.length - 1];
            const distM = last ? haversineDistanceMeters(last.lat, last.lng, lat, lng) : Infinity;
            if (!last || distM >= 5) {
              pts.push({
                lat,
                lng,
                ts: new Date().toISOString(),
                speed_kmh: speedKmh,
                accuracy_m: telemetryRef.current.accuracy,
              });
              if (Date.now() - lastRouteSyncAtRef.current > 10000) {
                void syncPatrolRoute("active");
              }
            }
          }
        }
      },
      () => {
        setHudHasFix(false);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 5000,
      },
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, []);

  // Screen Wake Lock management while auditing
  const acquireWakeLock = useCallback(async () => {
    if (typeof navigator === "undefined" || !("wakeLock" in navigator)) return;
    try {
      wakeLockRef.current = await navigator.wakeLock.request("screen");
      setWakeLockActive(true);
      wakeLockRef.current.addEventListener("release", () => {
        setWakeLockActive(false);
      });
    } catch {
      setWakeLockActive(false);
    }
  }, []);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible" && isAuditingRef.current) {
        void acquireWakeLock();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [acquireWakeLock]);

  // Speed-Adaptive Frame Capture Loop (paused <= 3 km/h, 5 FPS < 45 km/h, 10 FPS >= 45 km/h)
  const scheduleNextCapture = useCallback(() => {
    if (!isAuditingRef.current) return;

    const current = telemetryRef.current;
    if (!ignoreSpeedPauseRef.current && current.speedKmh <= MIN_SPEED_KMH) {
      drawOverlayBoxes([]);
      loopTimerRef.current = window.setTimeout(scheduleNextCapture, 250);
      return;
    }

    const activeFps = current.speedKmh >= HIGH_SPEED_KMH ? 10 : 5;
    const intervalMs = activeFps === 10 ? 100 : 200;

    const video = videoRef.current;
    if (video && video.readyState >= 2 && !inFlightRef.current) {
      inFlightRef.current = true;
      if (!offscreenCanvasRef.current) {
        offscreenCanvasRef.current = document.createElement("canvas");
      }
      const canvas = offscreenCanvasRef.current;
      const srcW = video.videoWidth || MAX_CAPTURE_DIM;
      const srcH = video.videoHeight || 720;
      const longest = Math.max(srcW, srcH);
      const scale = longest > MAX_CAPTURE_DIM ? MAX_CAPTURE_DIM / longest : 1;
      const targetW = Math.max(1, Math.round(srcW * scale));
      const targetH = Math.max(1, Math.round(srcH * scale));
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");

      if (ctx) {
        ctx.drawImage(video, 0, 0, targetW, targetH);
        canvas.toBlob(
          async (blob) => {
            try {
              if (!blob) return;
              const telemetryJson = JSON.stringify({
                device_id: DEVICE_ID,
                timestamp: new Date().toISOString(),
                latitude: current.latitude ?? 37.07124,
                longitude: current.longitude ?? -8.10452,
                speed_kmh: current.speedKmh,
                gps_accuracy_m: current.accuracy ?? 10,
                sampling_fps: activeFps,
              });

              if (!navigator.onLine) {
                await enqueueOfflineFrame({
                  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                  blob,
                  telemetryJson,
                  createdAt: Date.now(),
                });
                setOfflineCount(await getOfflineQueueCount());
                return;
              }

              const result = await sendFramePayload(blob, telemetryJson);
              const detections: StreamDetection[] = Array.isArray(result?.detections)
                ? result.detections
                : [];
              setNearbyPoi(result?.nearby_poi ?? null);
              setMapMatchedRoad(result?.map_matched ?? null);
              drawOverlayBoxes(detections);

              const newlyLogged = Array.isArray(result?.newly_logged_tracks)
                ? result.newly_logged_tracks
                : [];
              for (const tr of newlyLogged) {
                if (typeof tr?.anomaly_id === "string" && tr.anomaly_id) {
                  routeAnomalyCodesRef.current.add(tr.anomaly_id);
                }
              }
              for (const det of detections) {
                if (typeof det.track_id === "number") {
                  if (!seenTrackIdsRef.current.has(det.track_id)) {
                    seenTrackIdsRef.current.add(det.track_id);
                    setSessionDetections(seenTrackIdsRef.current.size);
                  }
                }
              }
              if (newlyLogged.length > 0 && seenTrackIdsRef.current.size === 0) {
                setSessionDetections((prev) => prev + newlyLogged.length);
              }

              if (detections.length > 0) {
                const hasCritical = detections.some((d) => d.severity === "Crítica");
                if (hasCritical) {
                  playCriticalChime(audioCtxRef);
                  setLastCriticalAlert("Anomalia Crítica detetada!");
                  window.setTimeout(() => setLastCriticalAlert(null), 2500);
                }
              }
            } catch {
              if (blob) {
                const fallbackTelemetry = JSON.stringify({
                  device_id: DEVICE_ID,
                  timestamp: new Date().toISOString(),
                  latitude: current.latitude ?? 37.07124,
                  longitude: current.longitude ?? -8.10452,
                  speed_kmh: current.speedKmh,
                  gps_accuracy_m: current.accuracy ?? 10,
                  sampling_fps: activeFps,
                });
                await enqueueOfflineFrame({
                  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                  blob,
                  telemetryJson: fallbackTelemetry,
                  createdAt: Date.now(),
                });
                setOfflineCount(await getOfflineQueueCount());
              }
            } finally {
              inFlightRef.current = false;
            }
          },
          "image/jpeg",
          JPEG_QUALITY,
        );
      } else {
        inFlightRef.current = false;
      }
    }

    loopTimerRef.current = window.setTimeout(scheduleNextCapture, intervalMs);
  }, [drawOverlayBoxes, sendFramePayload]);

  const toggleAudit = async () => {
    if (isAuditing) {
      isAuditingRef.current = false;
      setIsAuditing(false);
      if (loopTimerRef.current !== null) {
        window.clearTimeout(loopTimerRef.current);
        loopTimerRef.current = null;
      }
      drawOverlayBoxes([]);
      if (wakeLockRef.current) {
        await wakeLockRef.current.release();
        wakeLockRef.current = null;
      }
      try {
        const flushRes = await fetch("/api/stream/flush", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ device_id: DEVICE_ID }),
        });
        if (flushRes.ok) {
          const flushData = await flushRes.json();
          const flushed = Array.isArray(flushData?.flushed_tracks) ? flushData.flushed_tracks : [];
          for (const tr of flushed) {
            if (typeof tr?.anomaly_id === "string" && tr.anomaly_id) {
              routeAnomalyCodesRef.current.add(tr.anomaly_id);
            }
          }
        }
      } catch {
        // Ignore flush network failure on audit stop
      }
      await syncPatrolRoute("completed");
      if (routeCodeRef.current) {
        setLastSavedRouteCode(routeCodeRef.current);
      }
      return;
    }

    seenTrackIdsRef.current.clear();
    setSessionDetections(0);
    setLastSavedRouteCode(null);
    const nowIso = new Date().toISOString();
    const stamp = nowIso.replace(/[-:T.]/g, "").slice(0, 14);
    routeCodeRef.current = `ROTA-${stamp}`;
    routeStartedAtRef.current = nowIso;
    routeAnomalyCodesRef.current.clear();
    routePointsRef.current =
      telemetryRef.current.hasFix &&
      telemetryRef.current.latitude !== null &&
      telemetryRef.current.longitude !== null
        ? [
            {
              lat: telemetryRef.current.latitude,
              lng: telemetryRef.current.longitude,
              ts: nowIso,
              speed_kmh: telemetryRef.current.speedKmh,
              accuracy_m: telemetryRef.current.accuracy,
            },
          ]
        : [];
    void syncPatrolRoute("active");
    isAuditingRef.current = true;
    setIsAuditing(true);
    await acquireWakeLock();
    scheduleNextCapture();
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-slate-950 text-white select-none">
      {/* Full-Screen Camera Video Feed */}
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className="absolute inset-0 h-full w-full object-cover"
      />

      {/* Live Bounding Box Overlay Canvas */}
      <canvas
        ref={overlayCanvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      {/* Camera Fallback / Error Banner */}
      {cameraError && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-slate-950/90 px-6 text-center">
          <Camera className="h-12 w-12 text-amber-400" />
          <p className="max-w-md text-sm leading-relaxed font-medium text-slate-100">
            {cameraError}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {typeof window !== "undefined" &&
              !window.isSecureContext &&
              window.location.protocol === "http:" && (
                <button
                  type="button"
                  onClick={() => {
                    window.location.href = window.location.href.replace(/^http:/i, "https:");
                  }}
                  className="rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-500"
                >
                  Abrir em HTTPS
                </button>
              )}
            <label className="cursor-pointer rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
              Capturar Foto (Câmara Nativa)
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const telemetryJson = JSON.stringify({
                      latitude: telemetryRef.current.latitude,
                      longitude: telemetryRef.current.longitude,
                      accuracy_m: telemetryRef.current.accuracy,
                      speed_kmh: telemetryRef.current.speedKmh,
                      timestamp: new Date().toISOString(),
                      device_id: "mobile-native-fallback",
                    });
                    const payload = await sendFramePayload(file, telemetryJson);
                    const count = Array.isArray(payload.detections) ? payload.detections.length : 0;
                    if (count > 0) {
                      setSessionDetections((c) => c + count);
                      await fetch("/api/stream/flush", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ device_id: "mobile-native-fallback" }),
                      }).catch(() => {});
                    }
                    setCameraError(
                      payload.status === "quality_rejected"
                        ? String(payload.message ?? "Fotograma rejeitado pelo controlo de qualidade.")
                        : `Análise concluída: ${count} deteção(ões) registada(s).`,
                    );
                  } catch {
                    setCameraError("Não foi possível enviar a fotografia para /api/stream/detect.");
                  }
                }}
              />
            </label>
            <button
              type="button"
              onClick={() => void startCamera()}
              className="rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/20"
            >
              Tentar Novamente
            </button>
            <Link
              href="/map"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/20"
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar ao Mapa
            </Link>
          </div>
        </div>
      )}

      {/* TOP HUD BAR */}
      <header className="relative z-20 flex items-start justify-between gap-2 bg-gradient-to-b from-slate-950/90 via-slate-950/55 to-transparent px-3 pt-3 pb-6 sm:px-6 sm:pt-4 sm:pb-8">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Exit / Back to Map Pill */}
          <Link
            href="/map"
            aria-label="Voltar ao mapa"
            title="Sair da captura em direto"
            className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-card/95 px-2.5 py-1 text-[11px] font-semibold text-foreground shadow-sm backdrop-blur-md transition-colors hover:bg-muted sm:px-3 sm:py-1.5 sm:text-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-primary" />
            <span>Voltar</span>
          </Link>

          {/* GPS Lock Pill */}
          <div className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-card/95 px-2.5 py-1 text-[11px] font-semibold text-foreground shadow-sm backdrop-blur-md sm:px-3 sm:py-1.5 sm:text-xs">
            <Satellite
              className={`h-3.5 w-3.5 ${
                hudHasFix ? "text-primary" : "text-amber-500"
              }`}
            />
            <span>
              {hudHasFix && hudAccuracyM !== null
                ? `±${hudAccuracyM}m`
                : "GPS..."}
            </span>
          </div>

          {/* Speed Pill */}
          <div className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-card/95 px-2.5 py-1 text-[11px] font-bold tabular-nums text-foreground shadow-sm backdrop-blur-md sm:px-3 sm:py-1.5 sm:text-xs">
            <Gauge className="h-3.5 w-3.5 text-primary" />
            <span>{Math.round(hudSpeedKmh)} km/h</span>
          </div>

          {/* Speed-Adaptive Sampling Badge */}
          {isAuditing && !ignoreSpeedPause && hudSpeedKmh <= MIN_SPEED_KMH ? (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-card/95 px-2.5 py-1 text-[11px] font-semibold text-foreground shadow-sm backdrop-blur-md sm:px-3 sm:py-1.5 sm:text-xs">
              <PauseCircle className="h-3.5 w-3.5 text-amber-500" />
              <span>Pausa (&lt;3 km/h)</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-card/95 px-2.5 py-1 text-[11px] font-semibold text-foreground shadow-sm backdrop-blur-md sm:px-3 sm:py-1.5 sm:text-xs">
              <Radio
                className={`h-3.5 w-3.5 text-primary ${
                  isAuditing ? "animate-pulse" : ""
                }`}
              />
              <span>
                {isAuditing ? `${samplingFps} FPS` : "Pronto"}
              </span>
            </div>
          )}
        </div>

        {/* Top-Right Compact Options Dropdown */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setOptionsOpen((prev) => !prev)}
            aria-expanded={optionsOpen}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border/80 bg-card/95 px-3 py-1.5 text-xs font-semibold text-foreground shadow-md backdrop-blur-md transition-colors hover:bg-muted"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-primary" />
            <span>Opções</span>
            {(ignoreSpeedPause || nearbyPoi || !isOnline || offlineCount > 0) && (
              <span className="size-2 rounded-full bg-amber-500" />
            )}
            <ChevronDown
              className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${
                optionsOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {optionsOpen && (
            <div className="absolute right-0 mt-2 flex w-64 flex-col gap-2 rounded-2xl border border-border/80 bg-card/95 p-3 text-xs text-card-foreground shadow-2xl backdrop-blur-xl">
              {/* Temporary button to bypass < 3 km/h pause */}
              <button
                type="button"
                onClick={toggleIgnoreSpeedPause}
                className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left font-semibold transition-colors ${
                  ignoreSpeedPause
                    ? "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-200"
                    : "border-border/70 bg-background/80 text-foreground hover:bg-muted/60"
                }`}
                title="Permitir captura mesmo quando o veículo está parado ou a baixa velocidade"
              >
                <span>Ignorar Pausa (&lt;3 km/h)</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    ignoreSpeedPause
                      ? "bg-amber-500 text-white"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {ignoreSpeedPause ? "ATIVO" : "DESLIGADO"}
                </span>
              </button>

              {/* Lens & Wake Lock */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/80 px-3 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <Camera className="h-3.5 w-3.5 shrink-0 text-primary" />
                  <span className="truncate font-medium text-foreground">{lensLabel}</span>
                </div>
                {wakeLockActive && (
                  <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    ECRÃ
                  </span>
                )}
              </div>

              {/* Map-Matched Road */}
              {mapMatchedRoad && (
                <div className="rounded-xl border border-border/70 bg-background/80 px-3 py-2 text-foreground">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Via detetada
                  </div>
                  <div className="mt-0.5 font-medium">
                    {mapMatchedRoad.street_name} • {mapMatchedRoad.road_class}
                    {mapMatchedRoad.snapped ? ` (±${mapMatchedRoad.snap_distance_m}m)` : ""}
                  </div>
                </div>
              )}

              {/* 100m Sensitive Zone Proximity Indicator */}
              {nearbyPoi && (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 font-medium text-amber-900 dark:text-amber-200">
                  ⚡ Zona Sensível (&lt;100m): {nearbyPoi.label_pt} ({nearbyPoi.distance_m}m)
                </div>
              )}

              {/* Offline IndexedDB Queue Pill */}
              {(!isOnline || offlineCount > 0) && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 font-medium text-rose-800 dark:text-rose-200">
                  <WifiOff className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Offline • {offlineCount} {offlineCount === 1 ? "fotograma" : "fotogramas"}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Center Critical Alert Toast */}
      {lastCriticalAlert && (
        <div className="pointer-events-none relative z-20 mx-auto flex items-center gap-2 rounded-full border border-red-400 bg-red-600/90 px-4 py-1.5 text-xs font-bold text-white shadow-lg sm:px-5 sm:py-2 sm:text-sm">
          <Volume2 className="h-4 w-4" />
          <span>{lastCriticalAlert}</span>
        </div>
      )}

      {/* BOTTOM HUD BAR */}
      <footer className="relative z-20 flex flex-col-reverse items-stretch justify-between gap-2 bg-gradient-to-t from-slate-950/95 via-slate-950/75 to-transparent px-3 pt-5 pb-4 sm:flex-row sm:items-center sm:gap-3 sm:px-6 sm:pt-8 sm:pb-5">
        <button
          type="button"
          onClick={() => void toggleAudit()}
          disabled={!cameraReady && !isAuditing}
          className={`inline-flex w-full items-center justify-center gap-2.5 rounded-2xl px-6 py-3.5 text-base font-bold shadow-xl transition-all active:scale-[0.98] disabled:opacity-50 sm:w-auto sm:min-w-[220px] sm:px-7 sm:py-4 ${
            isAuditing
              ? "bg-rose-600 text-white hover:bg-rose-500"
              : "bg-primary text-primary-foreground hover:bg-primary/90"
          }`}
        >
          {isAuditing ? (
            <>
              <Square className="h-5 w-5 fill-current" />
              Parar Auditoria
            </>
          ) : (
            <>
              <Play className="h-5 w-5 fill-current" />
              Iniciar Auditoria
            </>
          )}
        </button>

        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          {lastSavedRouteCode && !isAuditing && (
            <Link
              href={`/map?route=${encodeURIComponent(lastSavedRouteCode)}`}
              className="inline-flex items-center gap-2 rounded-xl border border-primary/40 bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground shadow-md transition-colors hover:bg-primary/90 sm:rounded-2xl sm:px-4 sm:py-3 sm:text-sm"
            >
              <span>Ver Rota no Mapa</span>
            </Link>
          )}
          <div className="inline-flex items-center gap-2 rounded-xl border border-border/80 bg-card/95 px-3.5 py-2 text-xs font-semibold text-foreground shadow-md backdrop-blur-md sm:rounded-2xl sm:px-4 sm:py-3 sm:text-sm">
            <Activity className="h-4 w-4 text-primary" />
            <span>
              Deteções:{" "}
              <strong className="font-mono text-sm text-primary sm:text-base">
                {sessionDetections}
              </strong>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
