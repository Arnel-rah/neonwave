export type NotificationKind = "follow";

export interface AppNotification {
  id: number;
  kind: NotificationKind;
  created_at: string;
  read_at: string | null;
  actor_username: string;
  actor_display_name: string | null;
  actor_avatar_url: string | null;
}

export interface NotificationsResponse {
  items: AppNotification[];
  unread_count: number;
}
