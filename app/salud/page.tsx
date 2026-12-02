import SaludDashboard from "@/components/salud/SaludDashboard";
import { loadSaludData } from "@/lib/saludData";

export const dynamic = "force-dynamic";

export const metadata = { title: "Salud · juanfher" };

export default async function SaludPage() {
  const data = await loadSaludData();
  return <SaludDashboard initial={data} serverNow={Date.now()} />;
}
