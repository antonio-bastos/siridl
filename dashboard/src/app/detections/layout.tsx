import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Feed de Deteções e Active Learning",
  description:
    "Auditoria de inferências YOLOv11s, revisão de amostras incertas e gestão do dataset de treino no Cloudflare R2.",
};

export default function DetectionsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
