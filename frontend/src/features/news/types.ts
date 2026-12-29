export type NewsStatus = 'DRAFT' | 'SCHEDULED' | 'PUBLISHED';

export interface NewsItem {
  id: string;
  title: string;
  excerpt: string | null;
  content: string;
  imageUrls: string[];
  status: NewsStatus;
  publishAt: string | null;
  publishedAt: string | null;
  isFeatured: boolean;
  featuredOrder: number;
  createdAt: string;
  updatedAt: string;
}