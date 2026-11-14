import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Entradas de Anomalias",
  description:
    "Registo municipal de anomalias viárias detetadas por YOLOv11s, classificação de gravidade e gestão de ordens de reparação no Concelho de Loulé.",
};

export default function EntradasLayout({ children }: { children: React.ReactNode }) {
  return children;
}
