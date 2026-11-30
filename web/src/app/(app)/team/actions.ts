"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { RM_COOKIE } from "@/lib/current-rm";
import { getRelationshipManager } from "@/mock/data";

/** Open another RM's book: remember the choice in a cookie, then go to their dashboard. */
export async function switchRelationshipManager(formData: FormData) {
  const id = String(formData.get("rmId") ?? "");
  if (await getRelationshipManager(id)) {
    (await cookies()).set(RM_COOKIE, id, { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 30 });
  }
  redirect("/dashboard");
}
