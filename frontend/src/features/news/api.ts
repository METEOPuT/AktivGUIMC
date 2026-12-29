import { fetchApi } from '../../api/fetchApi';
import type { NewsItem, NewsStatus } from './types';

async function readResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const body = await response.json().catch(() => null) as {
      message?: string | string[];
    } | null;

    const message = Array.isArray(body?.message)
      ? body.message.join(', ')
      : body?.message;

    throw new Error(message || 'Не удалось выполнить запрос');
  }

  return response.json() as Promise<T>;
}

export async function fetchPublishedNews() {
  return readResponse<NewsItem[]>(await fetchApi('/news'));
}

export async function fetchManagedNews(status?: NewsStatus) {
  const query = status ? `?status=${status}` : '';
  return readResponse<NewsItem[]>(await fetchApi(`/news/manage${query}`));
}

export async function saveNews(formData: FormData, id?: string) {
  return readResponse<NewsItem>(
    await fetchApi(id ? `/news/${id}` : '/news', {
      method: id ? 'PATCH' : 'POST',
      body: formData,
    }),
  );
}

export async function deleteNews(id: string) {
  return readResponse<{ success: boolean }>(
    await fetchApi(`/news/${id}`, { method: 'DELETE' }),
  );
}