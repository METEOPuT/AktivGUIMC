import { fetchApi } from '../../api/fetchApi';
import type { Activist, BirthdayUser } from './types';

export async function fetchActivists(): Promise<Activist[]> {
  const response = await fetchApi('/users/activists');
  if (!response.ok) throw new Error('Не удалось загрузить список активистов');
  return response.json();
}

export async function fetchUpcomingBirthdays(): Promise<BirthdayUser[]> {
  const response = await fetchApi('/users/birthdays');
  if (!response.ok) throw new Error('Не удалось загрузить данные о днях рождения');
  return response.json();
}