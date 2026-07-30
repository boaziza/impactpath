import { api } from "./client";
import type { Match } from "./types";

export interface MatchFilters {
  sector?: number;
  location?: string;
  type?: string;
  minScore?: number;
}

export const matchesApi = {
  list: (filters: MatchFilters = {}) => {
    const q = new URLSearchParams();
    if (filters.sector) q.set("sector", String(filters.sector));
    if (filters.location) q.set("location", filters.location);
    if (filters.type) q.set("type", filters.type);
    if (filters.minScore != null) q.set("minScore", String(filters.minScore));
    const qs = q.toString();
    return api.get<Match[]>(`/matches${qs ? `?${qs}` : ""}`);
  },
};
