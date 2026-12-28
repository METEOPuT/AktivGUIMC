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
  status: EventTaskStatus;
  sortOrder: number;
}

export interface EventParticipant {
  activistId: string;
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

export interface Event {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  coverUrl: string | null;
  points: number;
  startsAt: string;
  endsAt: string;
  status: EventStatus;
  type: { name: string };
  _count: { participants: number };
  tasks?: EventTask[];
  participants?: EventParticipant[];
}

export interface EventType {
  id: string;
  name: string;
}

export interface EventDraftTask {
  title: string;
  dueAt?: string;
  sortOrder: number;
}

export interface EventDraftParticipant {
  activistId: string;
  contribution: EventContribution;
  eventRole?: string;
}