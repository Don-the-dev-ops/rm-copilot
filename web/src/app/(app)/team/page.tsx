import type { Metadata } from "next";
import { ComingNext } from "@/components/coming-next";

export const metadata: Metadata = { title: { absolute: "Team | RM Copilot" } };

export default function Page() {
  return <ComingNext title="Team">The bankers on the team. Choose one to open their book.</ComingNext>;
}
