import { fetchApi } from '../../api/fetchApi';
import type { PendingApplication } from './types';

export async function fetchPendingApplications(): Promise<PendingApplication[]> {
  const response = await fetchApi('/users/pending');
  if (!response.ok) throw new Error('Ошибка загрузки');
  return response.json();
}

export async function processApplications(approveIds: string[], rejectIds: string[]) {
  const response = await fetchApi('/users/process-applications', {
    method: 'PATCH',
    body: JSON.stringify({ approveIds, rejectIds }),
  });
  if (!response.ok) throw new Error('Ошибка обработки');
  return response.json();
}