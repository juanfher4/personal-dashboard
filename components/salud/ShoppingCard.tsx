"use client";

import { useEffect, useState } from "react";
import type { ShopCategory, ShopItem } from "@/lib/types";
import { SHOP_CATEGORIES, postSalud } from "@/lib/rutina";

interface Props {
  items: ShopItem[];
  onChanged: () => void;
}

// Lista de la compra por categorías. Tocar un producto lo marca como "por comprar"
// (y otra vez lo desmarca). "Solo lo marcado" sirve para tenerla a mano en el súper.
export default function ShoppingCard({ items, onChanged }: Props) {
  const [onlyNeeded, setOnlyNeeded] = useState(false);
  // En el móvil (en el súper) abre directamente en "POR COMPRAR".
  useEffect(() => {
    if (window.matchMedia("(max-width: 767px)").matches) setOnlyNeeded(true);
  }, []);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<{ name: string; category: ShopCategory }>({ name: "", category: "varios" });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Cambios optimistas (needed / borrado) hasta el siguiente refetch.
  const [local, setLocal] = useState<Map<string, boolean | "deleted">>(new Map());
  useEffect(() => setLocal(new Map()), [items]);

  const view = items
    .filter((i) => local.get(i.id) !== "deleted")
    .map((i) => {
      const l = local.get(i.id);
      return typeof l === "boolean" ? { ...i, needed: l } : i;
    });
  const neededCount = view.filter((i) => i.needed).length;

  const run = async (patch: [string, boolean | "deleted"][], body: Record<string, unknown>) => {
    setLocal((m) => {
      const n = new Map(m);
      for (const [k, v] of patch) n.set(k, v);
      return n;
    });
    try {
      await postSalud(body);
    } catch (e) {
      setError((e as Error).message);
      setLocal(new Map());
    }
    onChanged();
  };

  const toggle = (i: ShopItem) => run([[i.id, !i.needed]], { action: "toggle_shop", id: i.id, needed: !i.needed });
  const remove = (i: ShopItem) => run([[i.id, "deleted"]], { action: "delete_shop", id: i.id });
  const clear = () =>
    neededCount && run(view.filter((i) => i.needed).map((i) => [i.id, false]), { action: "clear_shop" });

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      await postSalud({ action: "add_shop", ...form });
      setForm((f) => ({ ...f, name: "" }));
      onChanged();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section id="compra" className="card shop-card" data-cat="tasks" style={{ gridArea: "shop" }}>
      <div className="card-head">
        <div className="card-title">
          <span className="pill"></span> Lista de la compra
          <span className="num">
            · <b style={{ color: "var(--fg)" }}>{neededCount}</b> por comprar
          </span>
        </div>
        <div className="card-actions">
          <div className="seg" role="group" aria-label="Filtro">
            <button type="button" className={!onlyNeeded ? "on" : ""} onClick={() => setOnlyNeeded(false)}>
              TODO
            </button>
            <button type="button" className={onlyNeeded ? "on" : ""} onClick={() => setOnlyNeeded(true)}>
              POR COMPRAR
            </button>
          </div>
          <button
            className={`ico-btn${editing ? " on" : ""}`}
            type="button"
            onClick={() => setEditing((v) => !v)}
            title="Editar (borrar productos)"
            aria-pressed={editing}
          >
            ✎
          </button>
          <button className="btn shop-clear" type="button" onClick={clear} disabled={!neededCount} title="Desmarcar todo (tras hacer la compra)">
            Compra hecha
          </button>
        </div>
      </div>

      <form className="quick-add" onSubmit={add}>
        <input
          className="qa-input"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder="Añadir producto…"
          maxLength={80}
        />
        <select
          className="qa-select"
          value={form.category}
          onChange={(e) => setForm({ ...form, category: e.target.value as ShopCategory })}
          aria-label="Categoría"
        >
          {SHOP_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label.toUpperCase()}
            </option>
          ))}
        </select>
        <button className="meal-add" type="submit" disabled={saving}>
          +
        </button>
      </form>
      {error && <div className="form-error">{error}</div>}

      {onlyNeeded && neededCount === 0 && (
        <div className="shop-all-empty">
          Nada por comprar. Toca <b>TODO</b> y marca lo que te falte.
        </div>
      )}

      <div className="shop-cols">
        {SHOP_CATEGORIES.map((c) => {
          const list = view.filter((i) => i.category === c.id && (!onlyNeeded || i.needed));
          const n = view.filter((i) => i.category === c.id && i.needed).length;
          return (
            <div className={`shop-col${list.length === 0 ? " empty" : ""}`} key={c.id}>
              <div className="shop-cat">
                {c.label} {n > 0 && <b>{n}</b>}
              </div>
              <div className="shop-chips">
                {list.map((i) => (
                  <span className={`chip${i.needed ? " on" : ""}`} key={i.id}>
                    <button type="button" onClick={() => toggle(i)} aria-pressed={i.needed} title={i.needed ? "Quitar de la compra" : "Hay que comprarlo"}>
                      {i.name}
                    </button>
                    {editing && (
                      <button type="button" className="chip-del" onClick={() => remove(i)} aria-label={`Borrar ${i.name}`}>
                        ×
                      </button>
                    )}
                  </span>
                ))}
                {list.length === 0 && <span className="sched-empty">{onlyNeeded ? "Nada por comprar" : "Vacío"}</span>}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
