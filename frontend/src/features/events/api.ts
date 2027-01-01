import { fetchApi } from '../../api/fetchApi';
import type {
  Event,
  PublicEvent,
  EventAccess,
  EventRatingSettings,
  SaveEventType,
  EventDraftParticipant,
  EventDraftTask,
  EventTaskStatus,
  EventType,
} from './types';

export async function fetchEvents(): Promise<Event[]> {
  const response = await fetchApi('/events');

  if (!response.ok) {
    throw new Error('Не удалось загрузить мероприятия');
  }

  return response.json();
}

export async function fetchEvent(id: string): Promise<Event> {
  const response = await fetchApi(`/events/${id}`);

  if (!response.ok) {
    throw new Error('Не удалось загрузить мероприятие');
  }

  return response.json();
}

export async function fetchEventTypes(): Promise<EventType[]> {
  const response = await fetchApi('/events/types');

  if (!response.ok) {
    throw new Error('Не удалось загрузить типы мероприятий');
  }

  return response.json();
}

export async function createEvent(data: {
  title: string;
  description: string;
  location: string;
  startsAt: string;
  endsAt: string;
  typeId: string;
  tasks: EventDraftTask[];
  participants: EventDraftParticipant[];
}): Promise<Event> {
  const response = await fetchApi('/events', {
    method: 'POST',
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const message = Array.isArray(body?.message)
      ? body.message.join(' ')
      : body?.message;

    throw new Error(message || 'Не удалось создать мероприятие');
  }

  return response.json();
}

export async function addEventTask(
  eventId: string,
  title: string,
  dueAt?: string,
): Promise<void> {
  const response = await fetchApi(`/events/${eventId}/tasks`, {
    method: 'POST',
    body: JSON.stringify({ title, dueAt }),
  });

  if (!response.ok) {
    throw new Error('Не удалось добавить пункт плана');
  }
}

export async function updateEventTask(
  eventId: string,
  taskId: string,
  status: EventTaskStatus,
): Promise<void> {
  const response = await fetchApi(
    `/events/${eventId}/tasks/${taskId}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    },
  );

  if (!response.ok) {
    throw new Error('Не удалось обновить статус пункта');
  }
}

export async function deleteEventTask(
  eventId: string,
  taskId: string,
): Promise<void> {
  const response = await fetchApi(
    `/events/${eventId}/tasks/${taskId}`,
    { method: 'DELETE' },
  );

  if (!response.ok) {
    throw new Error('Не удалось удалить пункт плана');
  }
}

export async function saveEventParticipant(
  eventId: string,
  participant: EventDraftParticipant,
): Promise<void> {
  const response = await fetchApi(
    `/events/${eventId}/participants`,
    {
      method: 'POST',
      body: JSON.stringify(participant),
    },
  );

  if (!response.ok) {
    throw new Error('Не удалось сохранить участника');
  }
}

export async function removeEventParticipant(
  eventId: string,
  activistId: string,
): Promise<void> {
  const response = await fetchApi(
    `/events/${eventId}/participants/${activistId}`,
    { method: 'DELETE' },
  );

  if (!response.ok) {
    throw new Error('Не удалось убрать участника');
  }
}

async function eventJson<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetchApi(path, options);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(Array.isArray(body?.message) ? body.message.join(' ') : body?.message || 'Не удалось выполнить запрос');
  }
  return response.json();
}

export function fetchPublicEvents(): Promise<PublicEvent[]> {
  return eventJson('/events/public');
}

export function fetchEventAccess(): Promise<EventAccess> {
  return eventJson('/events/access');
}

export function saveEventTypeRating(id: string, settings: EventRatingSettings): Promise<EventType> {
  return eventJson(`/events/types/${id}/rating`, {
    method: 'PATCH', body: JSON.stringify(settings),
  });
}

export function updateEventPoints(id: string, points: number): Promise<Event> {
  return eventJson(`/events/${id}/points`, {
    method: 'PATCH', body: JSON.stringify({ points }),
  });
}

export function finalizeEventRating(id: string): Promise<Event> {
  return eventJson(`/events/${id}/rating/finalize`, { method: 'POST' });
}

export function fetchManagedEventTypes(): Promise<EventType[]> {
  return eventJson('/events/types/manage');
}

export function createEventType(data: SaveEventType): Promise<EventType> {
  return eventJson('/events/types', { method: 'POST', body: JSON.stringify(data) });
}

export function updateEventType(id: string, data: SaveEventType): Promise<EventType> {
  return eventJson(`/events/types/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
}

export function archiveEventType(id: string): Promise<EventType & { deleted: boolean }> {
  return eventJson(`/events/types/${id}`, { method: 'DELETE' });
}

export function restoreEventType(id: string): Promise<EventType> {
  return eventJson(`/events/types/${id}/restore`, { method: 'PATCH' });
}

export function deleteEvent(id: string): Promise<{ success: true; id: string; title: string; typeId: string }> {
  return eventJson(`/events/${id}`, { method: 'DELETE' });
}

export function updateEventCoefficients(
  id: string,
  coefficients: Partial<Pick<EventRatingSettings, 'orgPercent' | 'activeOrgPercent' | 'authorPercent'>>,
): Promise<Event> {
  return eventJson(`/events/${id}/coefficients`, {
    method: 'PATCH', body: JSON.stringify(coefficients),
  });
}
