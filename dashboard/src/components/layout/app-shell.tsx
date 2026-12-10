"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  ClipboardList,
  Cpu,
  MapPin,
  Megaphone,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Video,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export interface AppShellProps {
  children: React.ReactNode;
}

type NavItem = {
  label: string;
  hint: string;
  href: string;
  match: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  external?: boolean;
};

// Hick's / Miller's law: two small, labelled groups instead of one long list.
const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Monitorização",
    items: [
      {
        label: "Mapa de vias",
        hint: "Pinos no Concelho de Loulé",
        href: "/map",
        match: "/map",
        icon: MapPin,
      },
      {
        label: "Entradas",
        hint: "Registo de anomalias viárias",
        href: "/entradas",
        match: "/entradas",
        icon: ClipboardList,
      },
      {
        label: "Analítica e Previsões",
        hint: "KPIs, histórico e previsões",
        href: "/analytics",
        match: "/analytics",
        icon: BarChart3,
      },
      {
        label: "Eu Participo",
        hint: "Portal do Cidadão",
        href: "/participar",
        match: "/participar",
        icon: Megaphone,
      },
      {
        label: "Captura ao Vivo",
        hint: "Inspeção viária em tempo real",
        href: "/captura",
        match: "/captura",
        icon: Video,
      },
    ],
  },
  {
    title: "Modelo",
    items: [
      {
        label: "Feed de deteções",
        hint: "Revisão e melhoria do modelo",
        href: "/detections",
        match: "/detections",
        icon: Cpu,
      },
    ],
  },
];

const THEME_KEY = "siridl:theme";
const RAIL_KEY = "siridl:rail";

const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
  "/map": { title: "Mapa de estado da via", subtitle: "Concelho de Loulé" },
  "/market": { title: "Mapa de estado da via", subtitle: "Concelho de Loulé" },
  "/entradas": { title: "Entradas de Anomalias", subtitle: "Gestão e ordens de reparação municipal" },
  "/analytics": { title: "Analítica e Previsões", subtitle: "Indicadores operacionais, previsões e orçamento" },
  "/participar": { title: "Eu Participo", subtitle: "Portal do Cidadão · Loulé" },
  "/captura": { title: "Captura ao Vivo", subtitle: "Inspeção viária em tempo real" },
  "/detections": { title: "Feed de Deteções", subtitle: "Revisão de deteções e melhoria do modelo" },
};

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = React.useState(true);
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const [dark, setDark] = React.useState(false);

  React.useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  React.useEffect(() => {
    if (!mobileNavOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileNavOpen(false);
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [mobileNavOpen]);

  // Jakob's law: remember theme + rail like every other app does.
  React.useEffect(() => {
    try {
      const stored = window.localStorage.getItem(THEME_KEY);
      const isDark = stored
        ? stored === "dark"
        : window.matchMedia("(prefers-color-scheme: dark)").matches;
      document.documentElement.classList.toggle("dark", isDark);
      setDark(isDark);
      const storedRail = window.localStorage.getItem(RAIL_KEY);
      if (storedRail === "open" || storedRail === "closed") {
        setSidebarOpen(storedRail === "open");
      } else {
        // On compact laptops (768px–1279px), start with the 72px icon rail so the workspace has room.
        setSidebarOpen(window.innerWidth >= 1280);
      }
    } catch {
      // storage unavailable — keep defaults
    }
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      window.localStorage.setItem(THEME_KEY, next ? "dark" : "light");
    } catch {}
  };

  const toggleRail = () => {
    setSidebarOpen((v) => {
      try {
        window.localStorage.setItem(RAIL_KEY, v ? "closed" : "open");
      } catch {}
      return !v;
    });
  };

  // Keyboard shortcut: "[" toggles the rail (common in Linear/Notion/Figma).
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (e.key === "[" && !e.metaKey && !e.ctrlKey) toggleRail();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const headerMeta = PAGE_TITLES[pathname] ?? PAGE_TITLES["/map"];

  const renderNavLinks = (expanded: boolean, onNavigate?: () => void) => (
    <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-4" aria-label="Primary">
      {NAV_GROUPS.map((group) => (
        <div key={group.title} className="space-y-1">
          {expanded ? (
            <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {group.title}
            </p>
          ) : (
            <div className="mx-auto mb-2 h-px w-6 bg-border/80" />
          )}
          <div className={cn("space-y-1", expanded && "rounded-2xl border border-border/60 bg-muted/40 p-1")}>
            {group.items.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.match ||
                (item.match === "/map" && (pathname === "/" || pathname === "/market"));
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  prefetch={true}
                  target={item.external ? "_blank" : undefined}
                  onMouseEnter={() => {
                    if (!item.external) router.prefetch(item.href);
                  }}
                  onFocus={() => {
                    if (!item.external) router.prefetch(item.href);
                  }}
                  onClick={onNavigate}
                  title={expanded ? item.hint : `${item.label} — ${item.hint}`}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative flex h-9 items-center gap-2.5 rounded-xl px-2.5 text-[13px] font-medium",
                    "transition-all duration-150",
                    !expanded && "justify-center px-0",
                    active
                      ? "border border-border/80 bg-background text-foreground shadow-xs dark:bg-input/30"
                      : "border border-transparent text-muted-foreground hover:bg-background/60 hover:text-foreground",
                  )}
                >
                  <Icon
                    className={cn(
                      "size-4 shrink-0 transition-colors duration-150",
                      active
                        ? "text-primary"
                        : "text-muted-foreground group-hover:text-foreground",
                    )}
                  />
                  {expanded && (
                    <>
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      {item.badge && (
                        <span className="rounded-full bg-signal px-1.5 py-0.5 font-mono text-[10px] font-semibold text-signal-foreground tabular-nums">
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="flex h-svh w-full overflow-hidden bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-primary-foreground focus:shadow-lg"
      >
        Saltar para o conteúdo principal
      </a>
      {/* Desktop Sidebar — styled to match /map cards, inspector, and controls */}
      <aside
        className={cn(
          "sticky top-0 hidden h-svh shrink-0 flex-col border-r border-border/80 bg-card/95 text-card-foreground backdrop-blur-md md:flex",
          "transition-[width] duration-[var(--dur-base)] ease-[var(--ease-out)]",
          sidebarOpen ? "w-64" : "w-[72px]",
        )}
      >
        {/* Brand */}
        <div
          className={cn(
            "flex h-16 shrink-0 items-center gap-3 border-b border-border/80 px-4",
            !sidebarOpen && "justify-center px-0",
          )}
        >
          <div className="size-9 shrink-0 overflow-hidden rounded-full border border-border/80 bg-background shadow-xs">
            <img src="/sirilogo.webp" alt="SIRI-DL" className="size-full rounded-full object-cover" />
          </div>
          {sidebarOpen && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold tracking-tight text-foreground">
                SIRI-DL
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                Concelho de Loulé
              </p>
            </div>
          )}
        </div>

        {renderNavLinks(sidebarOpen)}

        <div className="shrink-0 border-t border-border/80 bg-muted/30 p-3">
          <Button
            variant="outline"
            size={sidebarOpen ? "sm" : "icon"}
            onClick={toggleTheme}
            aria-label={dark ? "Mudar para tema claro" : "Mudar para tema escuro"}
            title={dark ? "Tema claro" : "Tema escuro"}
            className={cn(
              "overflow-hidden rounded-xl bg-background hover:bg-accent/60 dark:bg-input/30 dark:hover:bg-input/50",
              sidebarOpen ? "w-full justify-start gap-2.5 px-3 text-xs font-medium" : "mx-auto flex",
            )}
          >
            <span
              key={dark ? "sun" : "moon"}
              className="inline-flex shrink-0 motion-safe:animate-in motion-safe:spin-in-90 motion-safe:fade-in motion-safe:duration-200"
            >
              {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </span>
            {sidebarOpen && <span>{dark ? "Tema claro" : "Tema escuro"}</span>}
          </Button>
        </div>
      </aside>

      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true" aria-label="Menu de navegação">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-68 max-w-[85vw] flex-col border-r border-border/80 bg-card/95 text-card-foreground shadow-2xl backdrop-blur-md">
            <div className="flex h-14 items-center justify-between gap-3 border-b border-border/80 px-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="size-8 shrink-0 overflow-hidden rounded-full border border-border/80 bg-background shadow-xs">
                  <img src="/sirilogo.webp" alt="SIRI-DL" className="size-full rounded-full object-cover" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold tracking-tight">SIRI-DL</p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    Concelho de Loulé
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Fechar menu"
                className="text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </Button>
            </div>
            {renderNavLinks(true, () => setMobileNavOpen(false))}
            <div className="shrink-0 border-t border-border/80 bg-muted/30 p-3">
              <Button
                variant="outline"
                size="sm"
                onClick={toggleTheme}
                aria-label={dark ? "Mudar para tema claro" : "Mudar para tema escuro"}
                className="w-full justify-start gap-2.5 rounded-xl bg-background px-3 text-xs font-medium hover:bg-accent/60 dark:bg-input/30 dark:hover:bg-input/50"
              >
                {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
                <span>{dark ? "Tema claro" : "Tema escuro"}</span>
              </Button>
            </div>
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b bg-background/85 px-3 backdrop-blur-xl sm:px-4 md:h-16 md:gap-3 md:px-6">
          <div className="flex min-w-0 items-center gap-2 md:gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Abrir menu de navegação"
            >
              <Menu className="size-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="hidden md:inline-flex"
              onClick={toggleRail}
              aria-label={sidebarOpen ? "Recolher barra lateral" : "Expandir barra lateral"}
              title="Alternar barra lateral  ["
            >
              {sidebarOpen ? <PanelLeftClose /> : <PanelLeftOpen />}
            </Button>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold tracking-tight sm:text-base">
                {headerMeta.title}
              </h1>
              <p className="hidden truncate text-xs text-muted-foreground sm:block">
                {headerMeta.subtitle}
              </p>
            </div>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="min-h-0 min-w-0 max-w-full flex-1 overflow-x-hidden overflow-y-auto p-0 focus:outline-none">
          <div className="h-full w-full">{children}</div>
        </main>
      </div>
    </div>
  );
};
