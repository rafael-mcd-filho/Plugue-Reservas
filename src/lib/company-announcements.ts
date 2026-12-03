import type { Notification } from '@/hooks/useSettings';

export function getUnreadCompanyAnnouncements(notifications: Notification[] = []) {
  return notifications.filter((notification) => !notification.is_read && notification.type !== 'reservation_change');
}
