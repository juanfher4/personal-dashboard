import DamDashboard from "@/components/dam/DamDashboard";
import { loadDamData } from "@/lib/damData";

export const dynamic = "force-dynamic";

export const metadata = { title: "DAM · juanfher" };

export default async function DamPage() {
  const data = await loadDamData();
  return <DamDashboard initial={data} serverNow={Date.now()} />;
}
