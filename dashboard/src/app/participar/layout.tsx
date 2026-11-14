import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Eu Participo — Portal do Cidadão",
  description:
    "Comunique buracos e anomalias na via pública no Concelho de Loulé com fotografia, validação automática por IA e georreferenciação.",
};

export default function ParticiparLayout({ children }: { children: React.ReactNode }) {
  return children;
}
