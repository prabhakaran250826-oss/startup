import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { notificationsApi } from '../api/client';

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    notificationsApi.list().then((r) => setNotifications(r.notifications || [])).catch(() => {});
  }, []);

  const markAll = async () => {
    await notificationsApi.readAll();
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            <Bell className="w-6 h-6 text-cyan-400" /> Notifications
          </h1>
          <p className="text-sm text-slate-400">Updates on projects, badges, payments, internships, and competitions.</p>
        </div>
        <button onClick={markAll} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl s2e-card text-xs font-bold text-cyan-300">
          <CheckCheck className="w-4 h-4" /> Mark All Read
        </button>
      </div>

      <div className="s2e-card rounded-2xl divide-y divide-slate-800">
        {!notifications.length ? (
          <p className="p-8 text-center text-xs text-slate-400">You have no notifications yet.</p>
        ) : (
          notifications.map((n) => (
            <div key={n.id} className={`p-4 ${n.is_read ? 'opacity-65' : ''}`}>
              <div className="flex justify-between gap-2">
                <p className="font-bold text-sm text-white">{n.title}</p>
                <span className="text-[11px] text-slate-400">{new Date(n.created_at).toLocaleDateString()}</span>
              </div>
              <p className="text-xs text-slate-300 mt-1">{n.message}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
