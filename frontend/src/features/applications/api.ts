import type { PendingApplication } from './types';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export async function fetchPendingApplications(): Promise<PendingApplication[]> {
  const response = await fetch(`${API_URL}/users/pending`);
  if (!response.ok) {
    throw new Error('Не удалось загрузить заявки');
  }
  return response.json();
}

export async function processApplications(approveIds: string[], rejectIds: string[]) {
  const response = await fetch(`${API_URL}/users/process-applications`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ approveIds, rejectIds }),
  });

  if (!response.ok) {
    throw new Error('Не удалось обработать заявки');
  }
  return response.json();
}