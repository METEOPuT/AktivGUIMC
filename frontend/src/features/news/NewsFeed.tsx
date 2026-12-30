import { useEffect, useState } from 'react';
import { fetchPublishedNews } from './api';
import type { NewsItem } from './types';
import './NewsFeed.css';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

interface NewsFeedProps {
  featuredOnly?: boolean;
}

export function NewsFeed({ featuredOnly = false }: NewsFeedProps) {
  const [items, setItems] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;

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
      <header className="news-feed__header">
        <h2>{featuredOnly ? 'Новости' : 'Все новости'}</h2>
      </header>

      {loading ? (
        <p className="news-feed__empty">Загружаем публикации…</p>
      ) : error ? (
        <p className="news-feed__empty">
          Не удалось загрузить новости. Попробуйте обновить страницу.
        </p>
      ) : items.length === 0 ? (
        <p className="news-feed__empty">
          Скоро здесь появятся новости Актива.
        </p>
      ) : (
        <div className="news-feed__grid">
          {items.map((item) => (
            <article
              className={`news-feed__card${
                item.imageUrls.length > 0
                  ? ''
                  : ' news-feed__card--no-image'
              }`}
              key={item.id}
            >
              <NewsCard item={item} />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function NewsCard({ item }: { item: NewsItem }) {
  const [imageIndex, setImageIndex] = useState(0);
  const imageCount = item.imageUrls.length;

  useEffect(() => {
    setImageIndex(0);
  }, [item.id, imageCount]);

  const showPrevious = () => {
    setImageIndex((current) => (current - 1 + imageCount) % imageCount);
  };

  const showNext = () => {
    setImageIndex((current) => (current + 1) % imageCount);
  };

  return (
    <>
      {imageCount > 0 && (
        <div className="news-feed__photo">
          <img
            className="news-feed__image"
            src={`${API_URL}${item.imageUrls[imageIndex]}`}
            alt={`Фото ${imageIndex + 1} к новости «${item.title}»`}
          />

          {imageCount > 1 && (
            <>
              <button
                type="button"
                className="news-feed__photo-arrow news-feed__photo-arrow--left"
                aria-label="Предыдущее фото"
                onClick={showPrevious}
              >
                ‹
              </button>

              <button
                type="button"
                className="news-feed__photo-arrow news-feed__photo-arrow--right"
                aria-label="Следующее фото"
                onClick={showNext}
              >
                ›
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
              key={`${item.id}-photo-${index}`}
              type="button"
              className={`news-feed__photo-indicator${
                index === imageIndex ? ' is-active' : ''
              }`}
              style={{ flexGrow: index === imageIndex ? 3 : 1 }}
              aria-label={`Показать фото ${index + 1} из ${imageCount}`}
              aria-current={index === imageIndex ? 'true' : undefined}
              onClick={() => setImageIndex(index)}
            />
          ))}
        </div>
      )}

      <div className="news-feed__body">
        <time>
          {item.publishedAt
            ? new Intl.DateTimeFormat('ru-RU', {
                dateStyle: 'long',
              }).format(new Date(item.publishedAt))
            : ''}
        </time>

        <h3>{item.title}</h3>
        <p>{item.excerpt || item.content}</p>
      </div>
    </>
  );
}