import RutinaDashboard from "@/components/rutina/RutinaDashboard";
import { loadRutinaData } from "@/lib/rutinaData";

export const dynamic = "force-dynamic";

export const metadata = { title: "Rutina · juanfher" };

export default async function RutinaPage() {
  const data = await loadRutinaData();
  return <RutinaDashboard initial={data} serverNow={Date.now()} />;
}
