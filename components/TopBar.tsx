"use client";

import Link from "next/link";
import type { SyncServiceStatus, SyncStatus } from "@/lib/types";

export type PageKey = "personal" | "rutina" | "dam";

interface Props {
  page: PageKey;
  now: Date;
  sync: SyncStatus | null;
}

/** Semana ISO-8601 (lunes a domingo). */
function isoWeek(d: Date): number {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
}

function ago(iso: string | null, now: Date): string {
  if (!iso) return "nunca";
  const min = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60_000));
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  return h < 24 ? `hace ${h} h` : `hace ${Math.round(h / 24)} d`;
}

function SyncChip({ label, s, now }: { label: string; s: SyncServiceStatus | undefined; now: Date }) {
  if (!s) return <span className="sync-chip">{label} · …</span>;
  if (!s.configured) {
    return (
      <span className="sync-chip off" title="Faltan variables de entorno en Vercel (y hay que volver a desplegar tras añadirlas)">
        {label} · SIN CONFIGURAR
      </span>
    );
  }
  if (s.error) {
    return (
      <span className="sync-chip err" title={s.error}>
        {label} · ERROR
      </span>
    );
  }
  return (
    <span className="sync-chip ok" title={s.count != null ? `${s.count} elementos sincronizados` : undefined}>
      {label} · {ago(s.last_at, now)}
    </span>
  );
}

export default function TopBar({ page, now, sync }: Props) {
  // Sin BD ya lo avisa el banner de "datos de ejemplo"; no duplicar.
  const firstError = sync && sync.db && (sync.calendar.error || sync.gmail.error);
  return (
    <>
      <div className="topbar">
        <div className="brand">
          <span className="dot"></span>
          <span className="crumb">juanfher</span>
          <nav className="tabs" aria-label="Páginas">
            <Link href="/" className={`tab${page === "personal" ? " active" : ""}`}>
              Personal
            </Link>
            <Link href="/rutina" className={`tab${page === "rutina" ? " active" : ""}`}>
              Rutina
            </Link>
            <Link href="/dam" className={`tab${page === "dam" ? " active" : ""}`}>
              DAM
            </Link>
          </nav>
        </div>
        <div className="topbar-right">
          <SyncChip label="CAL" s={sync?.calendar} now={now} />
          <SyncChip label="GMAIL" s={sync?.gmail} now={now} />
          <span suppressHydrationWarning>
            SEM <b style={{ color: "var(--fg)" }}>{isoWeek(now)}</b>
          </span>
        </div>
      </div>
      {firstError && (
        <div className="warn-banner" role="alert">
          ⚠ SINCRONIZACIÓN · {sync?.calendar.error ? `Calendar: ${sync.calendar.error}` : ""}
          {sync?.calendar.error && sync?.gmail.error ? " · " : ""}
          {sync?.gmail.error ? `Gmail: ${sync.gmail.error}` : ""}
        </div>
      )}
    </>
  );
}
