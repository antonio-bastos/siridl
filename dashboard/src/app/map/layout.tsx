import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Mapa de Estado da Via",
  description:
    "Mapa geoespacial SIG do Concelho de Loulé com pinos em direto, mapa térmico de degradação, índice por freguesia e rotas de captura.",
};

export default function MapLayout({ children }: { children: React.ReactNode }) {
  return children;
}
