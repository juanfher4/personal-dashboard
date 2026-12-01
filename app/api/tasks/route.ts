import { NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";
import { assertSameOrigin } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Personal tasks. Cookie-gated by middleware + same-origin checked.
//   { action: "create", title, priority?, tag?, due_label? } -> returns the row
//   { action: "complete", id }   (server stamps completed_at)
//   { action: "delete", id }
export async function POST(req: Request) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ ok: false, error: "bad origin" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid json" }, { status: 400 });
  }

  const sb = getServerSupabase();
  if (!sb) {
    return NextResponse.json({ ok: false, error: "supabase not configured" }, { status: 503 });
  }

  const action = String(body.action ?? "");
  const id = String(body.id ?? "");

  if (action === "create") {
    const title = String(body.title ?? "").trim().slice(0, 200);
    if (!title) return NextResponse.json({ ok: false, error: "missing title" }, { status: 400 });
    const priority = ["urgent", "important", "normal"].includes(String(body.priority))
      ? String(body.priority)
      : "normal";
    const { data: last } = await sb
      .from("tasks")
      .select("sort_order")
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    const { data, error } = await sb
      .from("tasks")
      .insert({
        title,
        priority,
        tag: String(body.tag ?? "PERS").trim().slice(0, 12).toUpperCase() || "PERS",
        due_label: String(body.due_label ?? "").trim().slice(0, 40) || "sin fecha",
        featured: true,
        done: false,
        sort_order: ((last?.sort_order as number) ?? 0) + 1,
      })
      .select()
      .single();
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, task: data });
  }

  if (!id) return NextResponse.json({ ok: false, error: "missing id" }, { status: 400 });

  if (action === "delete") {
    const { error } = await sb.from("tasks").delete().eq("id", id);
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action !== "complete") {
    return NextResponse.json({ ok: false, error: "unknown action" }, { status: 400 });
  }

  const { error } = await sb
    .from("tasks")
    .update({ done: true, completed_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
