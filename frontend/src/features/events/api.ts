import { fetchApi } from '../../api/fetchApi';
import type {
  Event,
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
  description?: string;
  location?: string;
  points: number;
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