"use client";

import { useEffect, useState } from "react";
import type { MealRow } from "@/lib/types";

// Diario de comidas SIN calorías: solo qué se come y en qué momento del día, para
// poder analizar la dieta al cabo de un mes (botón "Exportar 30 días").

const MEAL_TYPES = ["Desayuno", "Media mañana", "Comida", "Merienda", "Cena", "Picoteo", "Bebida"];

/** Tipo de comida sugerido según la hora actual. */
function suggestedType(d = new Date()): string {
  const h = d.getHours();
  if (h < 11) return "Desayuno";
  if (h < 13) return "Media mañana";
  if (h < 17) return "Comida";
  if (h < 20) return "Merienda";
  return "Cena";
}

const postMeal = (body: Record<string, unknown>) =>
  fetch("/api/meals", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

interface Props {
  initialMeals: MealRow[];
  daysLogged30: number;
}

export default function NutritionCard({ initialMeals, daysLogged30 }: Props) {
  const [meals, setMeals] = useState<MealRow[]>(
    [...initialMeals].sort((a, b) => a.sort_order - b.sort_order)
  );

  // Resync when the meal set changes externally (e.g. the Telegram bot adds/removes
  // a meal). Keyed on the id-set so in-progress edits (same ids) aren't clobbered.
  const incomingIds = initialMeals.map((m) => m.id).sort().join(",");
  useEffect(() => {
    setMeals([...initialMeals].sort((a, b) => a.sort_order - b.sort_order));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingIds]);

  const logged = meals.filter((m) => m.name.trim()).length;

  const patch = (id: string, fields: Partial<MealRow>) => {
    setMeals((cur) => cur.map((m) => (m.id === id ? { ...m, ...fields } : m)));
  };
  const persist = (id: string, fields: Partial<MealRow>) => {
    postMeal({ action: "update", id, fields }).catch(() => {});
  };

  const addMeal = async () => {
    const meal_type = suggestedType();
    try {
      const res = await postMeal({ action: "create", meal_type });
      const json = await res.json();
      if (res.ok && json?.meal) {
        setMeals((cur) => [...cur, json.meal as MealRow]);
        return;
      }
    } catch {
      /* fall through to a local-only row */
    }
    // No DB (or request failed): keep the logger usable in-memory.
    const sort_order = (meals[meals.length - 1]?.sort_order ?? 0) + 1;
    const id =
      typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `local-${Date.now()}`;
    setMeals((cur) => [...cur, { id, meal_type, name: "", kcal: 0, sort_order }]);
  };

  const delMeal = (id: string) => {
    setMeals((cur) => cur.filter((m) => m.id !== id));
    postMeal({ action: "delete", id }).catch(() => {});
  };

  return (
    <section
      id="comidas"
      className="card"
      data-cat="habits"
      style={{ gridArea: "nutr", "--accent": "oklch(0.74 0.14 150)" } as React.CSSProperties}
    >
      <div className="card-head">
        <div className="card-title">
          <span className="pill"></span> Comidas <span className="num">· diario</span>
        </div>
        <div className="card-actions">
          <span title="Días con al menos una comida apuntada en los últimos 30">
            REGISTRO · <b style={{ color: "var(--fg)" }}>{daysLogged30}</b>/30 días
          </span>
        </div>
      </div>

      <div className="diet-progress" aria-hidden>
        <i style={{ width: `${Math.min(100, (daysLogged30 / 30) * 100).toFixed(1)}%` }}></i>
      </div>

      <div className="nutri-right" style={{ borderTop: "none", paddingTop: 0, flex: 1 }}>
        <div className="meals-head">
          <span>Hoy</span>
          <button className="meal-add" type="button" onClick={addMeal}>
            + Añadir
          </button>
        </div>

        <div className="meal-list">
          {meals.length === 0 && (
            <div className="ev-empty">
              Apunta lo que comes (con cantidades aproximadas, bebidas y picoteos incluidos).
            </div>
          )}
          {meals.map((m) => (
            <div className="meal-row meal-row-nokcal" key={m.id}>
              <select
                className="meal-type-select"
                value={m.meal_type}
                onChange={(e) => {
                  patch(m.id, { meal_type: e.target.value });
                  persist(m.id, { meal_type: e.target.value });
                }}
                aria-label="Tipo de comida"
              >
                {(MEAL_TYPES.includes(m.meal_type) ? MEAL_TYPES : [m.meal_type, ...MEAL_TYPES]).map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <input
                className="meal-name"
                type="text"
                value={m.name}
                placeholder="p. ej. 2 huevos, tostada integral, café con leche"
                onChange={(e) => patch(m.id, { name: e.target.value })}
                onBlur={(e) => persist(m.id, { name: e.target.value })}
              />
              <button className="meal-del" type="button" title="Eliminar" onClick={() => delMeal(m.id)}>
                ×
              </button>
            </div>
          ))}
        </div>

        <div className="meal-foot">
          <span>
            <b>{logged}</b> registradas hoy
          </span>
          <a className="meal-export" href="/api/meals/export?days=30" title="Descarga un .md para analizarlo con Claude">
            ⇩ EXPORTAR 30 DÍAS
          </a>
        </div>
      </div>
    </section>
  );
}
