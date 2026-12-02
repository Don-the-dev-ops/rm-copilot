/** The Clients filter pills. A plain module (not "use client") so the server page
 *  can read the list too: values exported from a client file reach the server only as references. */
export const FILTERS = [
  { id: "all", label: "All clients", tone: "black" },
  { id: "flagged", label: "Flagged", tone: "gold" },
  { id: "risk", label: "Possible fraud", tone: "red" },
  { id: "opportunity", label: "Opportunities", tone: "green" },
  { id: "quiet", label: "Quiet", tone: "grey" },
] as const;
export type FilterId = (typeof FILTERS)[number]["id"];
