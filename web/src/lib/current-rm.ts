import { cookies } from "next/headers";
import { getFeaturedRelationshipManager, getRelationshipManager, type RelationshipManager } from "@/mock/data";

/** Cookie that remembers whose book the visitor has open. */
export const RM_COOKIE = "rm";

/**
 * The RM whose book the working screens show: the one picked on Team, or the
 * featured RM until the visitor switches. Reading the cookie makes the page
 * dynamic, so callers sit inside a <Suspense> boundary.
 */
export async function getCurrentRelationshipManager(): Promise<RelationshipManager> {
  const id = (await cookies()).get(RM_COOKIE)?.value;
  return (id && (await getRelationshipManager(id))) || getFeaturedRelationshipManager();
}
