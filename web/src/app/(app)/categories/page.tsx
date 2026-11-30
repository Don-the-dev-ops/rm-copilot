import type { Metadata } from "next";
import { ComingNext } from "@/components/coming-next";

export const metadata: Metadata = { title: { absolute: "Categories | RM Copilot" } };

export default function Page() {
  return <ComingNext title="Categories">A grid of the five stories the rules look for: possible fraud, idle cash, forex growth, salary increase and upgrade candidate.</ComingNext>;
}
