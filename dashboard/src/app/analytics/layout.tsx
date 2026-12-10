import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Analítica e Previsões",
  description:
    "Painel de analítica rodoviária, histórico, previsões, desempenho de manutenção e orçamento municipal.",
};

export default function AnalyticsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
