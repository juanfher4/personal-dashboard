"use client";

import { useCallback, useEffect, useState } from "react";
import type { DashboardData } from "@/lib/types";
import { todayInTz } from "@/lib/dates";
import { useNow } from "@/lib/hooks/useNow";
import AppFrame from "./AppFrame";
import Greeting from "./Greeting";
import CalendarCard from "./cards/CalendarCard";
import TasksCard from "./cards/TasksCard";
import InboxCard from "./cards/InboxCard";
import DailyRoutineCard from "./cards/DailyRoutineCard";
import TimeBarCard from "./cards/TimeBarCard";

// Pestaña "Hoy": organización y comunicación del día (horario diario, calendario,
// correo, tareas y línea de tiempo). En el móvil: Horario → Tareas → Calendario → Gmail.
export default function Dashboard({
  initial,
  serverNow,
}: {
  initial: DashboardData;
  serverNow: number;
}) {
  const [data, setData] = useState<DashboardData>(initial);
  const now = useNow(serverNow);
  // Day shown in the calendar list + bottom timeline (0 = today).
  const [selectedOffset, setSelectedOffset] = useState(0);

  // Refetch the full dataset from the server (service-role, daily tables scoped to
  // today). The browser never touches Supabase directly — the anon key isn't shipped.
  const refetch = useCallback(async () => {
    try {
      const res = await fetch("/api/data", { cache: "no-store" });
      if (!res.ok) return; // 401 (gate) / 503 (no DB) — keep current data
      setData((await res.json()) as DashboardData);
    } catch {
      /* offline — keep current data */
    }
  }, []);

  // Midnight rollover: when the local (APP_TZ) day changes, refetch so daily
  // cards reset on an already-open tab.
  useEffect(() => {
    let day = todayInTz();
    const id = setInterval(() => {
      const t = todayInTz();
      if (t !== day) {
        day = t;
        refetch();
      }
    }, 30_000);
    return () => clearInterval(id);
  }, [refetch]);

  // Poll periodically and refetch when the tab regains focus, so bot/Google
  // changes appear (e.g. after logging from Telegram and switching back).
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") refetch();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", refetch);
    const id = setInterval(refetch, 20_000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", refetch);
      clearInterval(id);
    };
  }, [refetch]);

  return (
    <AppFrame page="hoy" now={now} sourceError={data.sourceError} onSynced={refetch}>
      <Greeting data={data} now={now} />

      <div className="grid grid-hoy">
        <DailyRoutineCard routine={data.routine} checks={data.routineChecks} now={now} onChanged={refetch} />
        <CalendarCard
          events={data.events}
          now={now}
          selectedOffset={selectedOffset}
          onSelectDay={setSelectedOffset}
        />
        <TasksCard tasks={data.tasks} onChanged={refetch} />
        <InboxCard inbox={data.inbox} settings={data.settings} />
        <TimeBarCard events={data.events} selectedOffset={selectedOffset} now={now} />
      </div>
    </AppFrame>
  );
}
