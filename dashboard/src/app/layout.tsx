import type { Metadata, Viewport } from "next";
import React, { Suspense } from "react";
import "@fontsource/geist/400.css";
import "@fontsource/geist/500.css";
import "@fontsource/geist/600.css";
import "@fontsource/geist/700.css";
import "./globals.css";
import { Toaster } from "sonner";
import { AppShell } from "@/components/layout/app-shell";

const SITE_TITLE = "SIRI-DL · Inteligência Viária de Loulé";
const SITE_DESCRIPTION =
  "Plataforma municipal de monitorização rodoviária do Concelho de Loulé — deteção automática de buracos e anomalias no pavimento com YOLOv11s, mapa geoespacial SIG, rotas de captura em direto e portal Eu Participo.";

export const metadata: Metadata = {
  title: {
    default: SITE_TITLE,
    template: "%s · SIRI-DL Loulé",
  },
  description: SITE_DESCRIPTION,
  applicationName: "SIRI-DL",
  keywords: [
    "SIRI-DL",
    "Loulé",
    "Câmara Municipal de Loulé",
    "anomalias viárias",
    "buracos no pavimento",
    "YOLOv11",
    "SIG municipal",
    "manutenção rodoviária",
    "Eu Participo",
  ],
  authors: [{ name: "SIRI-DL · Município de Loulé" }],
  creator: "SIRI-DL",
  icons: {
    icon: [{ url: "/sirilogo.webp", type: "image/webp" }],
    shortcut: "/sirilogo.webp",
    apple: "/sirilogo.webp",
  },
  openGraph: {
    type: "website",
    locale: "pt_PT",
    siteName: SITE_TITLE,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-PT" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('siridl:theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}" }} /></head>
      <body className="min-h-svh bg-background font-sans text-foreground antialiased overflow-x-clip">
        <Suspense>
          <AppShell>{children}</AppShell>
          <Toaster richColors position="bottom-right" />
        </Suspense>
      </body>
    </html>
  );
}
