"use client";

import { useCallback, useEffect, useState } from "react";
import type { DamData } from "@/lib/types";
import { useNow } from "@/lib/hooks/useNow";
import { byDue, hm, urgency } from "@/lib/dam";
import { isoWeekdayYmd, todayInTz } from "@/lib/dates";
import { fmtLongDate, greetingWord } from "@/lib/format";
import AppFrame from "../AppFrame";
import ScheduleCard from "./ScheduleCard";
import DamTasksCard from "./DamTasksCard";
import ExamsCard from "./ExamsCard";
import PomodoroCard from "./PomodoroCard";
import StudyStatsCard from "./StudyStatsCard";

// Página "DAM": horario, tareas por módulo, exámenes, pomodoro y tiempo de estudio.
export default function DamDashboard({ initial, serverNow }: { initial: DamData; serverNow: number }) {
  const [data, setData] = useState<DamData>(initial);
  const [focusMode, setFocusMode] = useState(false);
  const now = useNow(serverNow);

  const refetch = useCallback(async () => {
    try {
      const res = await fetch("/api/dam", { cache: "no-store" });
      if (res.ok) setData((await res.json()) as DamData);
    } catch {
      /* offline */
    }
  }, []);

  useEffect(() => {
    window.addEventListener("focus", refetch);
    const id = setInterval(() => {
      // Refresh at midnight too (todayInTz changes).
      refetch();
    }, 60_000);
    return () => {
      window.removeEventListener("focus", refetch);
      clearInterval(id);
    };
  }, [refetch]);

  // Esc sale del modo foco.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFocusMode(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const today = todayInTz(now);
  const wd = isoWeekdayYmd(today);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const classesToday = data.schedule.filter((s) => s.weekday === wd);
  const classesLeft = classesToday.filter((s) => hm(s.end_time) > nowMin).length;
  const pending = data.tasks.filter((t) => !t.done && (t.kind === "tarea" || t.kind === "entrega"));
  const nextExam = data.tasks
    .filter((t) => !t.done && t.kind === "examen" && t.due_date && t.due_date >= today)
    .sort(byDue)[0];

  return (
    <AppFrame page="dam" now={now} sourceError={data.sourceError} focusMode={focusMode}>
      <div className="greeting">
        <h1>
          {greetingWord(now)}{" "}
          <span className="accent">
            — 2º DAM ·{" "}
            <span style={{ fontFamily: "var(--mono)", color: "var(--fg)" }} suppressHydrationWarning>
              {fmtLongDate(now)}
            </span>
          </span>
        </h1>
        <div className="meta" suppressHydrationWarning>
          <b>{classesLeft}</b>/{classesToday.length} CLASES QUEDAN HOY · <b>{pending.length}</b> TAREAS PENDIENTES ·{" "}
          {nextExam ? (
            <>
              PRÓX. EXAMEN <b>{urgency(nextExam, today).label.toUpperCase()}</b>
            </>
          ) : (
            "SIN EXÁMENES APUNTADOS"
          )}
        </div>
      </div>

      <div className="grid grid-dam">
        <ScheduleCard modules={data.modules} schedule={data.schedule} now={now} onChanged={refetch} />
        <ExamsCard modules={data.modules} tasks={data.tasks} today={today} onChanged={refetch} />
        <DamTasksCard modules={data.modules} tasks={data.tasks} today={today} onChanged={refetch} />
        <PomodoroCard
          modules={data.modules}
          tasks={data.tasks}
          focusMode={focusMode}
          onFocusMode={setFocusMode}
          onLogged={refetch}
        />
        <StudyStatsCard modules={data.modules} focus={data.focus} today={today} />
      </div>
    </AppFrame>
  );
}
