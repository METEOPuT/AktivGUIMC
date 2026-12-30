import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchPublishedNews } from './api';
import type { NewsItem, ImageCrop } from './types';
import './NewsFeed.css';

const API_URL =
  import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

interface NewsFeedProps {
  featuredOnly?: boolean;
}

export type NewsCardData = Pick<
  NewsItem,
  | 'id'
  | 'title'
  | 'excerpt'
  | 'content'
  | 'imageUrls'
  | 'imageCrops'
  | 'publishedAt'
>;

export function imageSource(url: string) {
  if (/^(https?:|blob:|data:)/i.test(url)) {
    return url;
  }

  return `${API_URL}${url}`;
}

export function NewsMediaIcon({
  direction,
}: {
  direction: 'left' | 'right' | 'close';
}) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {direction === 'left' && (
        <path d="M15 5L8 12L15 19" />
      )}

      {direction === 'right' && (
        <path d="M9 5L16 12L9 19" />
      )}

      {direction === 'close' && (
        <path d="M6 6L18 18M18 6L6 18" />
      )}
    </svg>
  );
}

export function CroppedNewsImage({
  url,
  crop,
  alt,
}: {
  url: string;
  crop?: ImageCrop | null;
  alt: string;
}) {
  return (
    <img
      className="news-feed__image"
      src={imageSource(url)}
      alt={alt}
      draggable={false}
      style={
        crop
          ? {
              width: `${100 / crop.width}%`,
              height: `${100 / crop.height}%`,
              left: `${(-crop.x / crop.width) * 100}%`,
              top: `${(-crop.y / crop.height) * 100}%`,
              objectFit: 'fill',
            }
          : undefined
      }
    />
  );
}

export function NewsFeed({
  featuredOnly = false,
}: NewsFeedProps) {
  const navigate = useNavigate();

  const [items, setItems] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError(false);

    fetchPublishedNews(featuredOnly)
      .then((result) => {
        if (active) setItems(result);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [featuredOnly]);

  return (
    <div className="news-feed">
      <div className="news-feed__header">
        <h2>{featuredOnly ? 'Новости' : 'Все новости'}</h2>
      </div>

      {loading ? (
        <p className="news-feed__empty">
          Загружаем публикации…
        </p>
      ) : error ? (
        <p className="news-feed__empty">
          Не удалось загрузить новости.
        </p>
      ) : items.length === 0 ? (
        <p className="news-feed__empty">
          Скоро здесь появятся новости Актива.
        </p>
      ) : (
        <div className="news-feed__grid">
          {items.map((item) => (
            <NewsCard
              key={item.id}
              item={item}
              onOpen={() => {
                navigate(`/news/${item.id}`, {
                  state: {
                    fromNewsFeed: true,
                    from: featuredOnly ? '/' : '/news',
                  },
                });
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function NewsCard({
  item,
  onOpen,
}: {
  item: NewsCardData;
  onOpen: () => void;
}) {
  const [imageIndex, setImageIndex] = useState(0);

  const imageCount = item.imageUrls.length;
  const currentIndex = Math.min(
    imageIndex,
    Math.max(0, imageCount - 1),
  );

  const showPrevious = () => {
    setImageIndex(
      (currentIndex - 1 + imageCount) % imageCount,
    );
  };

  const showNext = () => {
    setImageIndex((currentIndex + 1) % imageCount);
  };

  return (
    <article
      className={`news-feed__card${
        imageCount === 0
          ? ' news-feed__card--no-image'
          : ''
      }`}
    >
      {imageCount > 0 && (
        <div className="news-feed__photo">
          <CroppedNewsImage
            url={item.imageUrls[currentIndex]}
            crop={item.imageCrops?.[currentIndex]}
            alt={`Фото ${currentIndex + 1} к новости «${item.title}»`}
          />

          {imageCount > 1 && (
            <>
              <button
                type="button"
                className="news-media-button news-feed__photo-arrow news-feed__photo-arrow--left"
                aria-label="Предыдущее фото"
                onClick={showPrevious}
              >
                <NewsMediaIcon direction="left" />
              </button>

              <button
                type="button"
                className="news-media-button news-feed__photo-arrow news-feed__photo-arrow--right"
                aria-label="Следующее фото"
                onClick={showNext}
              >
                <NewsMediaIcon direction="right" />
              </button>
            </>
          )}
        </div>
      )}

      {imageCount > 1 && (
        <div
          className="news-feed__photo-indicators"
          aria-label="Выбор фотографии"
        >
          {item.imageUrls.map((_, index) => (
            <button
              type="button"
              key={`${item.id}-${index}`}
              className={`news-feed__photo-indicator${
                index === currentIndex ? ' is-active' : ''
              }`}
              style={{
                flexGrow: index === currentIndex ? 3 : 1,
              }}
              aria-label={`Фото ${index + 1} из ${imageCount}`}
              aria-current={
                index === currentIndex ? 'true' : undefined
              }
              onClick={() => setImageIndex(index)}
            />
          ))}
        </div>
      )}

      <div className="news-feed__body">
        {item.publishedAt && (
          <time dateTime={item.publishedAt}>
            {new Intl.DateTimeFormat('ru-RU', {
              dateStyle: 'long',
            }).format(new Date(item.publishedAt))}
          </time>
        )}

        <h3>{item.title}</h3>
        <p>{item.excerpt || item.content}</p>
      </div>

      <button
        type="button"
        className="news-feed__open"
        aria-label={`Открыть новость «${item.title}»`}
        onClick={onOpen}
      />
    </article>
  );
}