import { fetchApi } from '../../api/fetchApi';
import type { Event } from './types';

export async function fetchEvents(): Promise<Event[]> {
  const response = await fetchApi('/events');
  if (!response.ok) throw new Error('Не удалось загрузить мероприятия');
  return response.json();
}