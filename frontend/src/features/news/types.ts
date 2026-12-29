export type NewsStatus = 'DRAFT' | 'SCHEDULED' | 'PUBLISHED';

export interface NewsItem {
  id: string;
  title: string;
  excerpt: string | null;
  content: string;
  imageUrl: string | null;
  status: NewsStatus;
  publishAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}