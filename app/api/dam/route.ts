import { NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";
import { loadDamData } from "@/lib/damData";
import { todayInTz } from "@/lib/dates";
import { assertSameOrigin } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Página DAM. Protegido por el middleware de contraseña.
//   GET                                              -> DamData
//   POST { action: "add_task", title, kind, module_id?, due_date? }
//   POST { action: "complete_task" | "reopen_task" | "delete_task", id }
//   POST { action: "add_slot", weekday, start_time, end_time, module_id, room? }
//   POST { action: "delete_slot", id }
//   POST { action: "log_focus", minutes, module_id? }

export async function GET() {
  const data = await loadDamData();
  return NextResponse.json(data, { headers: { "cache-control": "no-store" } });
}

const KINDS = new Set(["tarea", "entrega", "examen", "hito"]);
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const YMD = /^\d{4}-\d{2}-\d{2}$/;

const bad = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });
const optStr = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) return bad("bad origin", 403);

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return bad("invalid json");
  }

  const sb = getServerSupabase();
  if (!sb) return bad("supabase not configured", 503);

  const action = String(body.action ?? "");
  const id = String(body.id ?? "");

  try {
    switch (action) {
      case "add_task": {
        const title = String(body.title ?? "").trim().slice(0, 200);
        const kind = String(body.kind ?? "tarea");
        const due = optStr(body.due_date);
        if (!title) return bad("falta el título");
        if (!KINDS.has(kind)) return bad("tipo no válido");
        if (due && !YMD.test(due)) return bad("fecha no válida");
        const { data, error } = await sb
          .from("dam_tasks")
          .insert({ title, kind, module_id: optStr(body.module_id), due_date: due })
          .select()
          .single();
        if (error) throw new Error(error.message);
        return NextResponse.json({ ok: true, task: data });
      }

      case "complete_task":
      case "reopen_task": {
        if (!id) return bad("missing id");
        const done = action === "complete_task";
        const { error } = await sb
          .from("dam_tasks")
          .update({ done, completed_at: done ? new Date().toISOString() : null })
          .eq("id", id);
        if (error) throw new Error(error.message);
        return NextResponse.json({ ok: true });
      }

      case "delete_task": {
        if (!id) return bad("missing id");
        const { error } = await sb.from("dam_tasks").delete().eq("id", id);
        if (error) throw new Error(error.message);
        return NextResponse.json({ ok: true });
      }

      case "add_slot": {
        const weekday = Number(body.weekday);
        const start = String(body.start_time ?? "");
        const end = String(body.end_time ?? "");
        const module_id = optStr(body.module_id);
        if (!(weekday >= 1 && weekday <= 7)) return bad("día no válido");
        if (!HHMM.test(start) || !HHMM.test(end) || end <= start) return bad("horas no válidas");
        if (!module_id) return bad("falta el módulo");
        const { data, error } = await sb
          .from("dam_schedule")
          .insert({ weekday, start_time: start, end_time: end, module_id, room: optStr(body.room)?.slice(0, 40) ?? null })
          .select()
          .single();
        if (error) throw new Error(error.message);
        return NextResponse.json({ ok: true, slot: data });
      }

      case "delete_slot": {
        if (!id) return bad("missing id");
        const { error } = await sb.from("dam_schedule").delete().eq("id", id);
        if (error) throw new Error(error.message);
        return NextResponse.json({ ok: true });
      }

      case "log_focus": {
        const minutes = Math.round(Number(body.minutes));
        if (!(minutes >= 1 && minutes <= 240)) return bad("minutos no válidos");
        const { data, error } = await sb
          .from("dam_focus")
          .insert({ minutes, module_id: optStr(body.module_id), day: todayInTz() })
          .select()
          .single();
        if (error) throw new Error(error.message);
        return NextResponse.json({ ok: true, focus: data });
      }

      default:
        return bad("unknown action");
    }
  } catch (e) {
    return bad((e as Error).message, 500);
  }
}
