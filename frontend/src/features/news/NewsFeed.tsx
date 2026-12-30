import { useEffect, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchPublishedNews } from './api';
import type { NewsItem } from './types';
import './NewsFeed.css';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

interface NewsFeedProps {
  featuredOnly?: boolean;
}

function imageSource(imageUrl: string) {
  if (
    imageUrl.startsWith('http://') ||
    imageUrl.startsWith('https://') ||
    imageUrl.startsWith('blob:') ||
    imageUrl.startsWith('data:')
  ) {
    return imageUrl;
  }

  return `${API_URL}${imageUrl}`;
}

export function NewsFeed({ featuredOnly = false }: NewsFeedProps) {
  const navigate = useNavigate();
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

  const openNews = (item: NewsItem) => {
    navigate(`/news/${item.id}`, { state: { news: item } });
  };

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
            <NewsCard
              key={item.id}
              item={item}
              onOpen={() => openNews(item)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function NewsCard({
  item,
  onOpen,
}: {
  item: NewsItem;
  onOpen: () => void;
}) {
  const [imageIndex, setImageIndex] = useState(0);
  const imageCount = item.imageUrls.length;

  useEffect(() => {
    setImageIndex(0);
  }, [item.id, imageCount]);

  const openWithKeyboard = (event: KeyboardEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget) return;

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onOpen();
    }
  };

  const showPrevious = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    setImageIndex((current) => (current - 1 + imageCount) % imageCount);
  };

  const showNext = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    setImageIndex((current) => (current + 1) % imageCount);
  };

  return (
    <article
      className={`news-feed__card${
        imageCount > 0 ? '' : ' news-feed__card--no-image'
      }`}
      role="link"
      tabIndex={0}
      aria-label={`Открыть новость «${item.title}»`}
      onClick={onOpen}
      onKeyDown={openWithKeyboard}
    >
      {imageCount > 0 && (
        <div className="news-feed__photo">
          <img
            className="news-feed__image"
            src={imageSource(item.imageUrls[imageIndex])}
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
              onClick={(event) => {
                event.stopPropagation();
                setImageIndex(index);
              }}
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
    </article>
  );
}