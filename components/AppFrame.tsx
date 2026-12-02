"use client";

import { useEffect, useRef, useState } from "react";
import type { SyncStatus } from "@/lib/types";
import TopBar, { type PageKey } from "./TopBar";

interface Props {
  page: PageKey;
  now: Date;
  /** Si se están mostrando datos de ejemplo, el motivo (se avisa arriba). */
  sourceError?: string | null;
  /** Se llama tras cada sincronización con Google (para refrescar datos). */
  onSynced?: () => void;
  focusMode?: boolean;
  children: React.ReactNode;
}

// Marco común de todas las páginas: lienzo de 1440px escalado a la ventana,
// barra superior con pestañas y estado de Calendar/Gmail, y pie.
export default function AppFrame({ page, now, sourceError, onSynced, focusMode, children }: Props) {
  const appRef = useRef<HTMLDivElement>(null);
  const [sync, setSync] = useState<SyncStatus | null>(null);

  // Scale the 1440px canvas to fill the viewport width, then size its height so
  // the grid stretches to fill the rest — full-bleed, no letterboxing.
  useEffect(() => {
    const fit = () => {
      const el = appRef.current;
      if (!el) return;
      const s = window.innerWidth / 1440;
      el.style.setProperty("--app-scale", String(s));
      el.style.height = `${window.innerHeight / s}px`;
    };
    fit();
    window.addEventListener("resize", fit);
    const t = setTimeout(fit, 300); // refit after fonts settle
    return () => {
      window.removeEventListener("resize", fit);
      clearTimeout(t);
    };
  }, []);

  // Pull Google Calendar + Gmail into the DB. The server rate-limits (≤ every
  // 10 min), so triggering on mount/focus/interval is cheap.
  const onSyncedRef = useRef(onSynced);
  onSyncedRef.current = onSynced;
  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const res = await fetch("/api/sync", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        setSync((await res.json()) as SyncStatus);
        onSyncedRef.current?.();
      } catch {
        /* offline / gated — ignore */
      }
    };
    run();
    window.addEventListener("focus", run);
    const id = setInterval(run, 5 * 60_000);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", run);
      clearInterval(id);
    };
  }, []);

  return (
    <div className="stage">
      <div className={`app${focusMode ? " focus-mode" : ""}`} ref={appRef} data-screen-label={`juanfher · ${page}`}>
        <TopBar page={page} now={now} sync={sync} />
        {sourceError && (
          <div className="warn-banner" role="alert">
            ⚠ DATOS DE EJEMPLO · {sourceError}
          </div>
        )}
        {children}
        <div className="footline">
          <span>juanfher · DASHBOARD</span>
          <span>{page === "dam" ? "2º DAM · IES H. LANZ · GRANADA" : page === "rutina" ? "RUTINA · HÁBITOS" : "DÍA A DÍA"}</span>
        </div>
      </div>
    </div>
  );
}
