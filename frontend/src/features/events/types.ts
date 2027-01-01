export type EventStatus =
  | 'PREPARATION'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export type EventTaskStatus = 'TODO' | 'DONE' | 'NOT_DONE';
export type EventContribution = 'PARTICIPANT' | 'AUTHOR' | 'DISTINGUISHED';

export interface EventTask {
  id: string;
  title: string;
  dueAt: string | null;
  assigneeActivistId: string | null;
  status: EventTaskStatus;
  sortOrder: number;
}

export interface EventParticipant {
  activistId: string;
  awardedPoints: number | null;
  isAuthor: boolean;
  isDistinguished: boolean;
  eventRole: string | null;
  activist: {
    id: string;
    photoUrl: string | null;
    user: {
      id: string;
      surname: string;
      name: string;
      patronymic: string | null;
      tg: string;
    };
  };
}

export interface PublicEvent {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  startsAt: string;
  endsAt: string;
}

export interface Event extends PublicEvent {
  type: { id: string; name: string };
  coverUrl: string | null;
  points: number;
  orgPercent: number;
  activeOrgPercent: number;
  authorPercent: number;
  ratingFinalizedAt: string | null;
  permissions?: { canManage: boolean; canEditTasks: boolean; canEditTeam: boolean };
  status: EventStatus;
  _count: { participants: number; tasks?: number };
  teamSummary?: { authors: string[]; activeOrgs: number; orgs: number };
  tasks?: EventTask[];
  participants?: EventParticipant[];
}

export interface EventRatingSettings {
  defaultPoints: number;
  orgPercent: number;
  activeOrgPercent: number;
  authorPercent: number;
}

export interface EventType extends EventRatingSettings {
  id: string;
  name: string;
  archivedAt: string | null;
  _count?: { events: number };
}

export interface SaveEventType extends EventRatingSettings {
  name: string;
}

export interface EventAccess {
  activistId: string | null;
  canManage: boolean;
}

export interface EventDraftTask {
  title: string;
  dueAt?: string;
  assigneeActivistId?: string;
  sortOrder: number;
}

export interface EventDraftParticipant {
  activistId: string;
  contribution: EventContribution;
  eventRole?: string;
}