import type { Metadata } from "next";
import { ComingNext } from "@/components/coming-next";

export const metadata: Metadata = { title: { absolute: "Clients | RM Copilot" } };

export default function Page() {
  return <ComingNext title="Clients">Thandi&apos;s whole book of 154 clients, flagged clients first.</ComingNext>;
}
