import { api } from "./client";
import type { AppNotification } from "./types";

export const notificationsApi = {
  list: () => api.get<AppNotification[]>("/notifications"),
  markRead: (id: string) =>
    api.patch<{ notificationId: string; isRead: boolean }>(`/notifications/${id}/read`),
};
