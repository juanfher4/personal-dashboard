"use client";

import type { DamFocus, DamModule } from "@/lib/types";
import { addDaysYmd, isoWeekdayYmd } from "@/lib/dates";
import { fmtDur } from "@/lib/format";

interface Props {
  modules: DamModule[];
  focus: DamFocus[];
  today: string;
}

const DOW = ["", "L", "M", "X", "J", "V", "S", "D"];

// Minutos de foco (pomodoro) de los últimos 7 días: por día y por módulo.
// Un solo color (magnitud), con etiquetas de texto: la identidad no depende del color.
export default function StudyStatsCard({ modules, focus, today }: Props) {
  const days = Array.from({ length: 7 }, (_, i) => addDaysYmd(today, i - 6));
  const perDay = days.map((d) => focus.filter((f) => f.day === d).reduce((a, f) => a + f.minutes, 0));
  const todayMin = perDay[6];
  const weekMin = perDay.reduce((a, b) => a + b, 0);
  const maxDay = Math.max(60, ...perDay);

  const perModule = modules
    .map((m) => ({ m, min: focus.filter((f) => f.module_id === m.id).reduce((a, f) => a + f.minutes, 0) }))
    .filter((x) => x.min > 0)
    .sort((a, b) => b.min - a.min);
  const other = focus.filter((f) => !f.module_id || !modules.some((m) => m.id === f.module_id)).reduce((a, f) => a + f.minutes, 0);
  if (other > 0) perModule.push({ m: { id: "OTRO", name: "Sin módulo", hue: 0, sort_order: 99 }, min: other });
  const maxMod = Math.max(1, ...perModule.map((x) => x.min));

  // Racha: días seguidos (hasta hoy, o hasta ayer si hoy aún no) con algo de foco.
  let streak = 0;
  for (let i = todayMin > 0 ? 6 : 5; i >= 0 && perDay[i] > 0; i--) streak++;

  return (
    <section className="card" data-cat="invest" style={{ gridArea: "stats" }}>
      <div className="card-head">
        <div className="card-title">
          <span className="pill"></span> Estudio <span className="num">· 7 días</span>
        </div>
        <div className="card-actions">
          <span>
            HOY · <b style={{ color: "var(--fg)" }}>{fmtDur(todayMin)}</b>
          </span>
          <span>
            SEMANA · <b style={{ color: "var(--fg)" }}>{fmtDur(weekMin)}</b>
          </span>
          <span>
            RACHA · <b style={{ color: "var(--fg)" }}>{streak}</b> d
          </span>
        </div>
      </div>

      <div className="study-cols" role="img" aria-label={`Minutos de foco por día: ${days.map((d, i) => `${d} ${perDay[i]} min`).join(", ")}`}>
        {days.map((d, i) => (
          <div className={`sc-col${i === 6 ? " today" : ""}`} key={d} title={`${d} · ${fmtDur(perDay[i])}`}>
            <span className="sc-val">{perDay[i] ? fmtDur(perDay[i]) : ""}</span>
            <div className="sc-bar-wrap">
              <div className="sc-bar" style={{ height: `${(perDay[i] / maxDay) * 100}%` }}></div>
            </div>
            <span className="sc-lbl">{DOW[isoWeekdayYmd(d)]}</span>
          </div>
        ))}
      </div>

      <div className="study-mods">
        {perModule.length === 0 && <div className="ev-empty">Aún no hay sesiones. Empieza un pomodoro →</div>}
        {perModule.map(({ m, min }) => (
          <div className="sm-row" key={m.id} title={`${m.name} · ${fmtDur(min)}`}>
            <span className="sm-lbl">{m.id}</span>
            <div className="sm-track">
              <div className="sm-fill" style={{ width: `${(min / maxMod) * 100}%` }}></div>
            </div>
            <span className="sm-val">{fmtDur(min)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
