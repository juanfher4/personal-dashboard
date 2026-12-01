import { NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";
import { syncCalendar, calendarConfigured } from "@/lib/syncCalendar";
import { syncGmail, gmailConfigured } from "@/lib/syncGmail";
import type { SyncStatus } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// IMAP + iCal pueden tardar más que el límite por defecto de Vercel (10 s).
export const maxDuration = 60;

// Pulls Google Calendar (iCal) + Gmail (IMAP) into the dashboard tables.
// Triggered by the dashboard on load/focus; rate-limited via sync_state so
// frequent triggers don't hammer Google. Gated by the password middleware.
// Pass ?force=1 to bypass the rate limit (manual test).
// Always returns a SyncStatus so the UI can show what is (not) working and why.

const STALE_MS = 10 * 60_000; // re-sync at most every 10 minutes

export async function GET(req: Request) {
  const sb = getServerSupabase();
  const status: SyncStatus = {
    db: Boolean(sb),
    calendar: { configured: calendarConfigured(), last_at: null, error: null, count: null },
    gmail: { configured: gmailConfigured(), last_at: null, error: null, count: null },
  };
  if (!sb) {
    status.calendar.error = status.gmail.error = "Supabase no configurado";
    return NextResponse.json(status);
  }

  const force = new URL(req.url).searchParams.get("force") === "1";
  const now = Date.now();

  // select("*") so this still works before migration 0007 adds the error columns.
  const { data: state, error: stateErr } = await sb
    .from("sync_state")
    .select("*")
    .eq("id", "default")
    .maybeSingle();
  if (stateErr) {
    const msg = `tabla sync_state: ${stateErr.message} (¿ejecutaste la migración 0003?)`;
    status.calendar.error = status.gmail.error = msg;
    return NextResponse.json(status);
  }

  const s = (state ?? {}) as Record<string, unknown>;
  const str = (k: string) => (typeof s[k] === "string" ? (s[k] as string) : null);
  const num = (k: string) => (typeof s[k] === "number" ? (s[k] as number) : null);
  status.calendar = { ...status.calendar, last_at: str("calendar_at"), error: str("calendar_error"), count: num("calendar_count") };
  status.gmail = { ...status.gmail, last_at: str("gmail_at"), error: str("gmail_error"), count: num("gmail_count") };

  // Retry quickly after a failure; otherwise respect the rate limit.
  const due = (last: string | null, err: string | null) =>
    force || Boolean(err) || !last || now - new Date(last).getTime() > STALE_MS;

  const patch: Record<string, unknown> = {};
  const nowIso = new Date(now).toISOString();
  const hasErrCols = "calendar_error" in s;

  if (status.calendar.configured && due(status.calendar.last_at, status.calendar.error)) {
    try {
      const n = await syncCalendar(sb);
      status.calendar = { ...status.calendar, last_at: nowIso, error: null, count: n };
      patch.calendar_at = nowIso;
      if (hasErrCols) Object.assign(patch, { calendar_error: null, calendar_count: n });
    } catch (e) {
      status.calendar.error = (e as Error).message;
      if (hasErrCols) patch.calendar_error = status.calendar.error;
    }
  }

  if (status.gmail.configured && due(status.gmail.last_at, status.gmail.error)) {
    try {
      const r = await syncGmail(sb);
      status.gmail = { ...status.gmail, last_at: nowIso, error: null, count: r.count };
      patch.gmail_at = nowIso;
      if (hasErrCols) Object.assign(patch, { gmail_error: null, gmail_count: r.count });
    } catch (e) {
      status.gmail.error = (e as Error).message;
      if (hasErrCols) patch.gmail_error = status.gmail.error;
    }
  }

  if (Object.keys(patch).length) {
    await sb.from("sync_state").upsert({ id: "default", ...patch }, { onConflict: "id" });
  }

  return NextResponse.json(status);
}
