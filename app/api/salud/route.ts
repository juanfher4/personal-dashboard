import { NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";
import { loadSaludData } from "@/lib/saludData";
import { routineDay, SHOP_CATEGORIES } from "@/lib/rutina";
import { todayInTz } from "@/lib/dates";
import { assertSameOrigin } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Pestaña Salud (y el horario diario de la pestaña Hoy). Protegido por el middleware.
//   GET                                                      -> SaludData
//   POST { action: "toggle_routine", id, checked }           (horario diario, hoy)
//   POST { action: "reset_routine" }                         (desmarca todo hoy)
//   POST { action: "save_movement", steps?, exercise_min?, distance_km? }  (hoy, manual)
//   POST { action: "add_shop", name, category }
//   POST { action: "toggle_shop", id, needed }
//   POST { action: "delete_shop", id }
//   POST { action: "clear_shop" }                            (desmarca toda la lista)
//   POST { action: "save_habit", day, alcohol?, exercise?, cigarettes? }  (upsert parcial)
//   POST { action: "delete_habit", day }

export async function GET() {
  const data = await loadSaludData();
  return NextResponse.json(data, { headers: { "cache-control": "no-store" } });
}

const YMD = /^\d{4}-\d{2}-\d{2}$/;
const CATS = new Set<string>(SHOP_CATEGORIES.map((c) => c.id));

const bad = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });
const ok = (extra: Record<string, unknown> = {}) => NextResponse.json({ ok: true, ...extra });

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
      // ---------- Horario diario ----------
      case "toggle_routine": {
        if (!id) return bad("missing id");
        const day = routineDay();
        const { error } = body.checked
          ? await sb.from("routine_checks").upsert({ day, item_id: id }, { onConflict: "day,item_id" })
          : await sb.from("routine_checks").delete().eq("day", day).eq("item_id", id);
        if (error) throw new Error(error.message);
        return ok();
      }

      case "reset_routine": {
        const { error } = await sb.from("routine_checks").delete().eq("day", routineDay());
        if (error) throw new Error(error.message);
        return ok();
      }

      // ---------- Movimiento (manual hasta conectar Strava) ----------
      case "save_movement": {
        const fields: Record<string, number> = {};
        const limits: Record<string, [number, number]> = {
          steps: [0, 200_000],
          exercise_min: [0, 1440],
          distance_km: [0, 500],
        };
        for (const [k, [min, max]] of Object.entries(limits)) {
          const raw = body[k];
          if (raw === undefined || raw === null || raw === "") continue;
          const n = Number(raw);
          if (!Number.isFinite(n) || n < min || n > max) return bad(`${k} no válido`);
          fields[k] = k === "distance_km" ? Math.round(n * 10) / 10 : Math.round(n);
        }
        if (!Object.keys(fields).length) return bad("nada que guardar");
        const { error } = await sb.from("movement").upsert({ day: todayInTz(), ...fields }, { onConflict: "day" });
        if (error) throw new Error(error.message);
        return ok();
      }

      // ---------- Lista de la compra ----------
      case "add_shop": {
        const name = String(body.name ?? "").trim().slice(0, 80);
        const category = String(body.category ?? "");
        if (!name) return bad("falta el producto");
        if (!CATS.has(category)) return bad("categoría no válida");
        const { data: dup } = await sb
          .from("shopping_items")
          .select("id")
          .eq("category", category)
          .ilike("name", name.replace(/[%_\\]/g, "\\$&"))
          .maybeSingle();
        if (dup) {
          // Ya existía: lo marcamos como "por comprar" en vez de duplicarlo.
          const { error } = await sb.from("shopping_items").update({ needed: true }).eq("id", dup.id);
          if (error) throw new Error(error.message);
          return ok({ existed: true });
        }
        const { error } = await sb
          .from("shopping_items")
          .insert({ name, category, needed: true, sort_order: 1000 });
        if (error) throw new Error(error.message);
        return ok();
      }

      case "toggle_shop": {
        if (!id) return bad("missing id");
        const { error } = await sb.from("shopping_items").update({ needed: Boolean(body.needed) }).eq("id", id);
        if (error) throw new Error(error.message);
        return ok();
      }

      case "delete_shop": {
        if (!id) return bad("missing id");
        const { error } = await sb.from("shopping_items").delete().eq("id", id);
        if (error) throw new Error(error.message);
        return ok();
      }

      case "clear_shop": {
        const { error } = await sb.from("shopping_items").update({ needed: false }).eq("needed", true);
        if (error) throw new Error(error.message);
        return ok();
      }

      // ---------- Tracker "Vicio" ----------
      case "save_habit": {
        const day = String(body.day ?? "");
        if (!YMD.test(day)) return bad("fecha no válida");
        const row: Record<string, unknown> = { day, updated_at: new Date().toISOString() };
        if (body.alcohol !== undefined) row.alcohol = Boolean(body.alcohol);
        if (body.exercise !== undefined) row.exercise = Boolean(body.exercise);
        if (body.cigarettes !== undefined) {
          const c = body.cigarettes === null ? null : Math.round(Number(body.cigarettes));
          if (c !== null && !(c >= 0 && c <= 200)) return bad("cigarros no válidos");
          row.cigarettes = c;
        }
        const { error } = await sb.from("habit_log").upsert(row, { onConflict: "day" });
        if (error) throw new Error(error.message);
        return ok();
      }

      case "delete_habit": {
        const day = String(body.day ?? "");
        if (!YMD.test(day)) return bad("fecha no válida");
        const { error } = await sb.from("habit_log").delete().eq("day", day);
        if (error) throw new Error(error.message);
        return ok();
      }

      default:
        return bad("unknown action");
    }
  } catch (e) {
    return bad((e as Error).message, 500);
  }
}
