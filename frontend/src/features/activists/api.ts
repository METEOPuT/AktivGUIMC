import type { Activist } from './types';
import type { BirthdayUser } from './types';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export async function fetchActivists(): Promise<Activist[]> {
  const response = await fetch(`${API_URL}/users/activists`);
  if (!response.ok) {
    throw new Error('Не удалось загрузить список активистов');
  }
  return response.json();
}

export async function fetchUpcomingBirthdays(): Promise<BirthdayUser[]> {
  const response = await fetch(`${API_URL}/users/birthdays`);
  if (!response.ok) {
    throw new Error('Не удалось загрузить данные о днях рождения');
  }
  return response.json();
}