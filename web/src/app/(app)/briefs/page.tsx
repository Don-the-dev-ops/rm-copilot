import type { Metadata } from "next";
import { ComingNext } from "@/components/coming-next";

export const metadata: Metadata = { title: { absolute: "Historical briefs | RM Copilot" } };

export default function Page() {
  return <ComingNext title="Historical briefs">Every brief the AI has written, with the model, prompt version and whether it was reused.</ComingNext>;
}
