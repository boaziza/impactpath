import { api } from "./client";
import type { AppStatus, StudentApplication } from "./types";

export const applicationsApi = {
  apply: (opportunityId: string, coverNote: string) =>
    api.post<{ applicationId: string; opportunityId: string; opportunityTitle: string; status: AppStatus }>(
      "/applications",
      { opportunityId, coverNote }
    ),
  mine: () => api.get<StudentApplication[]>("/applications/me"),
  updateStatus: (id: string, status: AppStatus, notes?: string) =>
    api.patch<{ applicationId: string; status: AppStatus }>(`/applications/${id}/status`, { status, notes }),
};
