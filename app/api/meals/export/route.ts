import { getServerSupabase } from "@/lib/supabase/server";
import { addDaysYmd, timeInTz, todayInTz } from "@/lib/dates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Exporta el diario de comidas de los últimos N días (por defecto 30) como texto
// Markdown, listo para pegárselo a Claude y pedirle un análisis de la dieta.
//   GET /api/meals/export?days=30
// Protegido por el middleware de contraseña.

const ORDER = ["Desayuno", "Media mañana", "Comida", "Merienda", "Cena", "Picoteo", "Bebida"];

export async function GET(req: Request) {
  const sb = getServerSupabase();
  if (!sb) return new Response("Supabase no configurado", { status: 503 });

  const days = Math.min(120, Math.max(1, Number(new URL(req.url).searchParams.get("days")) || 30));
  const today = todayInTz();
  const from = addDaysYmd(today, -(days - 1));

  const { data, error } = await sb
    .from("meals")
    .select("logged_on,meal_type,name,sort_order,created_at")
    .gte("logged_on", from)
    .neq("name", "")
    .order("logged_on")
    .order("sort_order");
  if (error) return new Response(error.message, { status: 500 });

  const byDay = new Map<string, { type: string; name: string; time: string }[]>();
  for (const m of data ?? []) {
    const list = byDay.get(m.logged_on) ?? [];
    list.push({
      type: m.meal_type,
      name: m.name.trim(),
      time: m.created_at ? timeInTz(new Date(m.created_at)) : "",
    });
    byDay.set(m.logged_on, list);
  }

  const rank = (t: string) => {
    const i = ORDER.indexOf(t);
    return i === -1 ? ORDER.length : i;
  };

  const lines: string[] = [
    `# Diario de comidas · ${from} → ${today}`,
    "",
    `Días con registro: ${byDay.size} de ${days}.`,
    "(Hora = cuándo se apuntó en el panel, no necesariamente cuándo se comió.)",
    "",
  ];
  for (let i = 0; i < days; i++) {
    const day = addDaysYmd(from, i);
    const list = byDay.get(day);
    lines.push(`## ${day}`);
    if (!list?.length) {
      lines.push("- (sin registro)", "");
      continue;
    }
    list.sort((a, b) => rank(a.type) - rank(b.type));
    for (const m of list) lines.push(`- **${m.type}**${m.time ? ` (${m.time})` : ""}: ${m.name}`);
    lines.push("");
  }

  return new Response(lines.join("\n"), {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "content-disposition": `attachment; filename="comidas-${from}_${today}.md"`,
      "cache-control": "no-store",
    },
  });
}
