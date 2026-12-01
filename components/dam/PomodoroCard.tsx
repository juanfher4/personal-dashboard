"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { DamModule, DamTask } from "@/lib/types";
import { moduleColor, postDam } from "@/lib/dam";

interface Props {
  modules: DamModule[];
  tasks: DamTask[];
  focusMode: boolean;
  onFocusMode: (v: boolean) => void;
  onLogged: () => void;
}

const PRESETS = [
  { id: "25/5", work: 25, rest: 5 },
  { id: "50/10", work: 50, rest: 10 },
] as const;

type Phase = "work" | "rest";

interface TimerState {
  preset: (typeof PRESETS)[number]["id"];
  module_id: string;
  phase: Phase;
  running: boolean;
  /** Si corre: instante (ms) en que acaba la fase. */
  endsAt: number | null;
  /** Si está en pausa: ms que quedan. */
  remaining: number;
  /** Bloques de trabajo completados seguidos (se reinicia con «Terminar»). */
  cycles: number;
}

const KEY = "juanfher.pomodoro.v1";

const presetOf = (id: string) => PRESETS.find((p) => p.id === id) ?? PRESETS[0];

function initial(module_id: string): TimerState {
  return { preset: "25/5", module_id, phase: "work", running: false, endsAt: null, remaining: 25 * 60_000, cycles: 0 };
}

/** Pitido corto con WebAudio (sin archivos de sonido). */
function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [0, 0.35, 0.7].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.25);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.3);
    });
  } catch {
    /* sin audio */
  }
}

const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

// Pomodoro ligado a un módulo: cada bloque de trabajo terminado se guarda como
// sesión de foco (alimenta "Tiempo de estudio"). Sobrevive a recargas (localStorage).
export default function PomodoroCard({ modules, tasks, focusMode, onFocusMode, onLogged }: Props) {
  const [st, setSt] = useState<TimerState>(() => initial(modules[0]?.id ?? ""));
  const [, force] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const loaded = useRef(false);

  // Cargar/guardar estado.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setSt({ ...initial(modules[0]?.id ?? ""), ...(JSON.parse(raw) as TimerState) });
    } catch {
      /* ignore */
    }
    loaded.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (loaded.current) localStorage.setItem(KEY, JSON.stringify(st));
  }, [st]);

  const p = presetOf(st.preset);
  const left = st.running && st.endsAt ? st.endsAt - Date.now() : st.remaining;
  const total = (st.phase === "work" ? p.work : p.rest) * 60_000;

  const log = useCallback(
    async (minutes: number, module_id: string) => {
      if (minutes < 1) return;
      try {
        await postDam({ action: "log_focus", minutes, module_id: module_id || null });
        setMsg(`Guardados ${minutes} min de ${module_id || "estudio"}`);
        onLogged();
      } catch (e) {
        setMsg(`No se pudo guardar la sesión: ${(e as Error).message}`);
      }
    },
    [onLogged]
  );

  // Tic: refresco de pantalla + fin de fase.
  useEffect(() => {
    if (!st.running) return;
    const id = setInterval(() => {
      force((n) => n + 1);
      if (st.endsAt && Date.now() >= st.endsAt) {
        beep();
        if (st.phase === "work") {
          log(p.work, st.module_id);
          // Descanso arranca solo.
          setSt((s) => ({ ...s, phase: "rest", running: true, endsAt: Date.now() + p.rest * 60_000, remaining: p.rest * 60_000, cycles: s.cycles + 1 }));
          if (typeof Notification !== "undefined" && Notification.permission === "granted") {
            new Notification("¡Bloque terminado!", { body: `Descanso de ${p.rest} min.` });
          }
        } else {
          setSt((s) => ({ ...s, phase: "work", running: false, endsAt: null, remaining: p.work * 60_000 }));
          if (typeof Notification !== "undefined" && Notification.permission === "granted") {
            new Notification("Fin del descanso", { body: "Cuando quieras, siguiente bloque." });
          }
        }
      }
    }, 500);
    return () => clearInterval(id);
  }, [st, p, log]);

  // Cuenta atrás en el título de la pestaña.
  useEffect(() => {
    const base = "DAM · juanfher";
    document.title = st.running ? `${mmss(left)} ${st.phase === "work" ? "· foco" : "· descanso"} — ${base}` : base;
  });
  useEffect(() => () => void (document.title = "DAM · juanfher"), []);

  const start = () => {
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
    setMsg(null);
    setSt((s) => ({ ...s, running: true, endsAt: Date.now() + s.remaining }));
  };
  const pause = () => setSt((s) => ({ ...s, running: false, remaining: Math.max(0, (s.endsAt ?? 0) - Date.now()), endsAt: null }));

  /** Terminar ya: guarda los minutos trabajados de este bloque y reinicia. */
  const finish = () => {
    if (st.phase === "work") {
      const worked = Math.floor((total - left) / 60_000);
      if (worked >= 1) log(worked, st.module_id);
    }
    setSt((s) => ({ ...s, phase: "work", running: false, endsAt: null, remaining: presetOf(s.preset).work * 60_000, cycles: s.phase === "work" ? 0 : s.cycles }));
  };

  const setPreset = (id: TimerState["preset"]) =>
    setSt((s) => (s.running ? s : { ...s, preset: id, phase: "work", remaining: presetOf(id).work * 60_000 }));

  const m = modules.find((x) => x.id === st.module_id);
  const nextTask = tasks
    .filter((t) => !t.done && t.module_id === st.module_id && t.due_date)
    .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? ""))[0];
  const progress = Math.min(1, Math.max(0, 1 - left / total));
  const R = 52;
  const C = 2 * Math.PI * R;

  return (
    <section
      className={`card pomo${focusMode ? " pomo-focus" : ""}`}
      data-cat="invest"
      style={{ gridArea: "pomo", "--mod": moduleColor(m) } as React.CSSProperties}
    >
      <div className="card-head">
        <div className="card-title">
          <span className="pill"></span> Pomodoro <span className="num">· {st.phase === "work" ? "foco" : "descanso"}</span>
        </div>
        <div className="card-actions">
          <button className={`day-jump${focusMode ? " on" : ""}`} type="button" onClick={() => onFocusMode(!focusMode)} title="Oculta el resto del panel (Esc para salir)">
            {focusMode ? "SALIR FOCO" : "MODO FOCO"}
          </button>
        </div>
      </div>

      <div className="pomo-controls">
        <select
          className="qa-select"
          value={st.module_id}
          disabled={st.running}
          onChange={(e) => setSt((s) => ({ ...s, module_id: e.target.value }))}
          aria-label="Módulo"
        >
          {modules.map((x) => (
            <option key={x.id} value={x.id}>
              {x.id} · {x.name}
            </option>
          ))}
        </select>
        <div className="seg">
          {PRESETS.map((x) => (
            <button key={x.id} type="button" className={st.preset === x.id ? "on" : ""} onClick={() => setPreset(x.id)} disabled={st.running}>
              {x.id}
            </button>
          ))}
        </div>
      </div>

      <div className="pomo-dial">
        <svg viewBox="0 0 120 120" aria-hidden>
          <circle cx="60" cy="60" r={R} className="pd-track" />
          <circle
            cx="60"
            cy="60"
            r={R}
            className={`pd-val ${st.phase}`}
            strokeDasharray={C.toFixed(2)}
            strokeDashoffset={(C * (1 - progress)).toFixed(2)}
          />
        </svg>
        <div className="pd-center">
          <b suppressHydrationWarning>{mmss(left)}</b>
          <small>{st.phase === "work" ? st.module_id : "DESCANSO"}</small>
        </div>
      </div>

      {nextTask && st.phase === "work" && <div className="pomo-hint">Pendiente: {nextTask.title}</div>}

      <div className="pomo-buttons">
        {st.running ? (
          <button className="btn" type="button" onClick={pause}>
            Pausa
          </button>
        ) : (
          <button className="btn primary" type="button" onClick={start}>
            {left < total ? "Seguir" : st.phase === "work" ? "Empezar" : "Descanso"}
          </button>
        )}
        <button className="btn" type="button" onClick={finish} disabled={left >= total && !st.running}>
          {st.phase === "work" ? "Terminar y guardar" : "Saltar descanso"}
        </button>
      </div>

      <div className="footline" style={{ marginTop: 0 }}>
        <span>BLOQUES SEGUIDOS · {st.cycles}</span>
        <span>{msg ?? ""}</span>
      </div>
    </section>
  );
}
