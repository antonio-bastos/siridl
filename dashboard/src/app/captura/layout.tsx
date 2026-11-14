import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Captura ao Vivo (Dashcam)",
  description:
    "Modo dashcam móvel em tempo real com deteção YOLOv11s, rastreamento ByteTrack, telemetria GPS e registo automático de percursos de patrulha.",
};

export default function CapturaLayout({ children }: { children: React.ReactNode }) {
  return children;
}
