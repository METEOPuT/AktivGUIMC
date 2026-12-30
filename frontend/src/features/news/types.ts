export type NewsStatus =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'PUBLISHED';

export interface ImageCrop {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface NewsItem {
  id: string;
  title: string;
  excerpt: string | null;
  content: string;
  imageUrls: string[];
  imageCrops: Array<ImageCrop | null>;
  status: NewsStatus;
  publishAt: string | null;
  publishedAt: string | null;
  isFeatured: boolean;
  featuredOrder: number;
  createdAt: string;
  updatedAt: string;
}