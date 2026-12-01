import "server-only";
import * as mock from "@/mock/data";
import * as live from "./sql";

/**
 * The one place screens get data from. USE_MOCK=true serves src/mock/data.ts
 * (no database needed); anything else (the default) reads the Azure SQL views.
 * Types and constants still live in src/mock/data.ts and are re-exported here.
 */
export * from "@/mock/data";

const useMock = (process.env.USE_MOCK ?? "false").toLowerCase() === "true";

/** Mock mode has no brief log of real briefs: nothing is shown until one is generated against SQL. */
const mockBriefs = {
  getTodaysBrief: async (clientId: string): Promise<mock.Brief | null> => (void clientId, null),
  getTodaysBriefs: async (rmId: string): Promise<Record<string, mock.Brief>> => (void rmId, {}),
  getLatestBrief: async (clientId: string): Promise<mock.Brief | null> => (void clientId, null),
};

const source = useMock ? { ...mock, ...mockBriefs } : live;

export const getRunInfo = source.getRunInfo;
export const getRelationshipManagers = source.getRelationshipManagers;
export const getRelationshipManager = source.getRelationshipManager;
export const getFeaturedRelationshipManager = source.getFeaturedRelationshipManager;
export const getTodayCalls = source.getTodayCalls;
export const getTodaySummary = source.getTodaySummary;
export const getTopSpenders = source.getTopSpenders;
export const getClientBook = source.getClientBook;
export const getClient = source.getClient;
export const getTodaysBrief = source.getTodaysBrief;
export const getTodaysBriefs = source.getTodaysBriefs;
export const getLatestBrief = source.getLatestBrief;
export const getBriefLog = source.getBriefLog;
export const getBriefHistory = source.getBriefHistory;
export const getSignalRules = source.getSignalRules;
export const getDashboard = source.getDashboard;
export const getCategories = source.getCategories;
export const getCategory = source.getCategory;
