import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import { isMockGroupEnabled } from '@/api/mockConfig';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { MockBadge } from '@/components/ui/MockBadge';
import { useAuth } from '@/context/AuthContext';
import type { MockNotificationItem } from '@/mocks/mockStore';

interface NotificationsResponse {
  items: MockNotificationItem[];
  unreadCount: number;
}

export const NotificationsDrawer: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const enabled = isMockGroupEnabled('notifications');

  const { data } = useQuery({
    queryKey: ['notifications', user?.id ?? null],
    enabled,
    queryFn: async () => {
      const res = await api.get<NotificationsResponse>('/notifications');
      return res.data;
    },
    staleTime: 30_000,
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.post(`/notifications/${encodeURIComponent(id)}/read`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: async () => {
      await api.post('/notifications/read-all');
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const unread = data?.unreadCount ?? 0;
  const items = data?.items ?? [];
  const prevUnreadRef = useRef(unread);
  const [shakeBell, setShakeBell] = useState(false);

  useEffect(() => {
    if (unread > prevUnreadRef.current) {
      setShakeBell(true);
      const timer = window.setTimeout(() => setShakeBell(false), 500);
      prevUnreadRef.current = unread;
      return () => window.clearTimeout(timer);
    }
    prevUnreadRef.current = unread;
    return undefined;
  }, [unread]);

  if (!enabled) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-testid="notifications-trigger"
        aria-label={t('notifications.openLabel', 'Notifications ({{count}} unread)', {
          count: unread,
        })}
        className="civic-tile-accent relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] transition-[transform,box-shadow] duration-150 hover:-translate-y-px hover:shadow-accent active:scale-[0.96] motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 sm:h-10 sm:w-10 sm:rounded-[14px]"
      >
        <Bell className={`h-4.5 w-4.5 text-white ${shakeBell ? 'civic-bell-shake' : ''}`} aria-hidden="true" />
        <span className="sr-only">
          {t('notifications.openLabel', 'Notifications ({{count}} unread)', {
            count: unread,
          })}
        </span>
        {unread > 0 && (
          <span
            key={unread}
            aria-hidden="true"
            className="absolute -right-1 -top-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#131a2e] px-1 font-stat text-[11px] font-bold leading-none text-white ring-2 ring-[var(--shell)] transition-transform duration-200 motion-reduce:transition-none"
          >
            <span>{unread}</span>
          </span>
        )}
      </button>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={t('notifications.title', 'Notifications')}
        description={t('notifications.subtitle', 'Updates on your reports and requests')}
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <MockBadge group="notifications" />
            {unread > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                loading={markAllMutation.isPending}
                onClick={() => markAllMutation.mutate()}
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {t('notifications.markAllRead', 'Mark all read')}
              </Button>
            )}
          </div>

          {items.length === 0 ? (
            <p className="py-6 text-center text-sm text-ink-muted">
              {t('notifications.empty', 'No notifications yet.')}
            </p>
          ) : (
            <ul className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {items.map((item) => (
                <li
                  key={item.id}
                  className={`rounded-2xl border p-3.5 text-sm ${
                    item.read
                      ? 'border-border bg-surface text-ink-muted'
                      : 'border-brand/40 bg-brand-soft/40 text-ink'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold">{item.title}</div>
                    <span className="font-ticket text-[11px] text-ink-muted">
                      {item.ticketNo}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">{item.message}</p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <time className="text-[11px] text-ink-muted">
                      {new Date(item.createdAt).toLocaleString()}
                    </time>
                    {!item.read && (
                      <button
                        type="button"
                        onClick={() => markReadMutation.mutate(item.id)}
                        className="text-xs font-semibold text-brand hover:underline"
                      >
                        {t('notifications.markRead', 'Mark read')}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Dialog>
    </>
  );
};
