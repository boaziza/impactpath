import { api, API_BASE, getToken } from "./client";
import type { AdminAnalytics, AdminListing, PendingEmployer, PendingStaff } from "./types";

export const adminApi = {
  analytics: () => api.get<AdminAnalytics>("/admin/analytics"),
  pendingEmployers: () => api.get<PendingEmployer[]>("/admin/employers/pending"),
  decideEmployer: (id: string, approve: boolean) =>
    api.patch<{ employerId: string; isApproved: boolean }>(`/admin/employers/${id}`, { approve }),
  pendingStaff: () => api.get<PendingStaff[]>("/admin/staff/pending"),
  decideStaff: (id: string, approve: boolean) =>
    api.patch<{ userId: string; isApproved: boolean }>(`/admin/staff/${id}`, { approve }),
  listings: () => api.get<AdminListing[]>("/admin/listings"),
  removeListing: (id: string) =>
    api.delete<{ opportunityId: string; removed: boolean }>(`/admin/listings/${id}`),

  // CSV export needs the Authorization header, so fetch as a blob and trigger a download.
  downloadReport: async (from?: string, to?: string) => {
    const q = new URLSearchParams();
    if (from) q.set("from", from);
    if (to) q.set("to", to);
    const qs = q.toString();
    const res = await fetch(`${API_BASE}/admin/reports${qs ? `?${qs}` : ""}`, {
      headers: { Authorization: `Bearer ${getToken()}` },
    });
    if (!res.ok) throw new Error("Could not generate the report.");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "impactpath-applications.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
