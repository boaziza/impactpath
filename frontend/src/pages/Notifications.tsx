import { useEffect, useState } from "react";
import { notificationsApi } from "../api/notifications";
import type { ApiError, AppNotification } from "../api/types";

export function Notifications() {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    notificationsApi
      .list()
      .then((data) => !cancelled && setItems(data))
      .catch((err) => !cancelled && setError((err as ApiError).message ?? "Couldn't load notifications."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  async function markRead(id: string) {
    try {
      await notificationsApi.markRead(id);
      setItems((prev) => prev.map((n) => (n.notificationId === id ? { ...n, isRead: true } : n)));
    } catch {
      /* ignore */
    }
  }

  async function markAllRead() {
    const unread = items.filter((n) => !n.isRead);
    await Promise.all(unread.map((n) => notificationsApi.markRead(n.notificationId).catch(() => {})));
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
  }

  const unreadCount = items.filter((n) => !n.isRead).length;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Notifications</h1>
          <p>New matches, application updates, and activity on your opportunities.</p>
        </div>
        {unreadCount > 0 && (
          <button className="btn btn-secondary" onClick={markAllRead}>Mark all read</button>
        )}
      </div>

      {loading && <p>Loading…</p>}
      {error && <div className="form-error-banner">{error}</div>}
      {!loading && !error && items.length === 0 && (
        <div className="card"><p className="muted" style={{ margin: 0 }}>You're all caught up.</p></div>
      )}

      <div className="notif-list">
        {items.map((n) => (
          <div className={`notif-item${n.isRead ? "" : " unread"}`} key={n.notificationId}>
            <div className="notif-body">
              <div>{n.message}</div>
              <div className="notif-time">{new Date(n.timestamp).toLocaleString()}</div>
            </div>
            {!n.isRead && (
              <button className="btn btn-secondary" onClick={() => markRead(n.notificationId)}>Mark read</button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
