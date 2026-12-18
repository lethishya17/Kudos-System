export type UserRole = 'USER' | 'ADMIN';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  department: string | null;
  role: UserRole;
}

export interface Colleague {
  id: string;
  email: string;
  name: string;
  department: string | null;
}

export interface KudosPerson {
  id: string;
  name: string;
  department: string | null;
}

export interface KudosItem {
  id: string;
  message: string;
  createdAt: string;
  sender: KudosPerson;
  recipient: KudosPerson;
}

export interface ModeratedKudosItem extends KudosItem {
  isVisible: boolean;
  moderatedBy: string | null;
  moderatedAt: string | null;
  reasonForModeration: string | null;
  moderator: { id: string; name: string } | null;
}

export interface FeedResponse {
  items: KudosItem[];
  nextCursor: string | null;
}

export interface ModerationFeedResponse {
  items: ModeratedKudosItem[];
  nextCursor: string | null;
}
