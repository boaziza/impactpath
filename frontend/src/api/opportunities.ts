import { api } from "./client";
import type { Opportunity, EmployerApplication, RankedStudent } from "./types";

export interface OpportunityPayload {
  title: string;
  description: string;
  missionTags: string;
  type: string;
  location: string;
  compensation: string;
  deadline: string | null;
  sectorIds: number[];
  skillIds: number[];
}

export const opportunitiesApi = {
  create: (payload: OpportunityPayload) => api.post<Opportunity>("/opportunities", payload),
  update: (id: string, payload: OpportunityPayload) =>
    api.put<Opportunity>(`/opportunities/${id}`, payload),
  deactivate: (id: string) => api.patch<Opportunity>(`/opportunities/${id}/deactivate`),
  get: (id: string) => api.get<Opportunity>(`/opportunities/${id}`),
  mine: () => api.get<Opportunity[]>("/opportunities/mine"),
  applications: (id: string) => api.get<EmployerApplication[]>(`/opportunities/${id}/applications`),
  rankedStudents: (id: string) => api.get<RankedStudent[]>(`/opportunities/${id}/matches`),
};
