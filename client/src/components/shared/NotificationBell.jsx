import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, AlertTriangle, CheckCircle2, Info, Check } from 'lucide-react';
import { api } from '../../services/api';
import { formatDateTime } from '../../utils/formatters';

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [liveAlerts, setLiveAlerts] = useState([]);
  const containerRef = useRef(null);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await api.get('/api/notifications');
      setNotifications(res.notifications || []);
      setLiveAlerts(res.liveAlerts || []);
    } catch {
      // Ignore transient errors in header bell
    }
  }, []);

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(loadNotifications, 45000);
    return () => clearInterval(interval);
  }, [loadNotifications]);

  useEffect(() => {
    const onOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const markAsRead = async (id) => {
    try {
      await api.patch(`/api/notifications/${id}/read`, {});
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
    } catch {
      // ignore
    }
  };

  const unreadSaved = notifications.filter((n) => !n.is_read).length;
  const totalCount = unreadSaved + liveAlerts.length;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          loadNotifications();
        }}
        className="relative rounded-xl border border-stone-200 bg-white p-2 text-stone-600 hover:bg-stone-50 hover:text-stone-900"
        aria-label="View notifications"
      >
        <Bell className="h-5 w-5" />
        {totalCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1 text-[11px] font-bold text-white">
            {totalCount > 99 ? '99+' : totalCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 sm:w-96 rounded-2xl border border-stone-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3">
            <h3 className="text-sm font-bold text-stone-900">Store Notifications</h3>
            <span className="text-xs font-medium text-stone-500">
              {totalCount} active
            </span>
          </div>

          <div className="max-h-96 divide-y divide-stone-100 overflow-y-auto">
            {liveAlerts.length === 0 && notifications.length === 0 ? (
              <p className="p-6 text-center text-sm text-stone-500">
                Everything looks healthy in your store!
              </p>
            ) : (
              <>
                {liveAlerts.map((alert) => (
                  <div key={alert.id} className="flex items-start gap-3 bg-amber-50/60 px-4 py-3">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-amber-900">{alert.title}</p>
                      <p className="mt-0.5 text-xs text-amber-800">{alert.message}</p>
                    </div>
                  </div>
                ))}

                {notifications.map((item) => {
                  const isSuccess = item.notification_type === 'payment_success';
                  const isWarn =
                    item.notification_type === 'low_stock' ||
                    item.notification_type === 'payment_failed' ||
                    item.notification_type === 'payment_reminder';
                  const Icon = isSuccess ? CheckCircle2 : isWarn ? AlertTriangle : Info;
                  const iconColor = isSuccess
                    ? 'text-emerald-600'
                    : isWarn
                      ? 'text-amber-600'
                      : 'text-sky-600';

                  return (
                    <div
                      key={item.id}
                      className={`flex items-start gap-3 px-4 py-3 ${
                        item.is_read ? 'opacity-65' : 'bg-brand-50/20'
                      }`}
                    >
                      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-stone-900">{item.title}</p>
                        <p className="mt-0.5 text-xs text-stone-600">{item.message}</p>
                        <p className="mt-1 text-[11px] text-stone-400">
                          {formatDateTime(item.created_at)}
                        </p>
                      </div>
                      {!item.is_read && (
                        <button
                          type="button"
                          onClick={() => markAsRead(item.id)}
                          title="Mark as read"
                          className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-brand-700"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
