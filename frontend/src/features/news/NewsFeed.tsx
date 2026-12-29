import { useEffect, useState } from 'react';
import { fetchPublishedNews } from './api';
import type { NewsItem } from './types';
import './NewsFeed.css';

const API_URL = 'http://localhost:3000';

export function NewsFeed() {
  const [items, setItems] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;

    fetchPublishedNews()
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
  }, []);

  return (
    <div className="news-feed">
      <header className="news-feed__header">
        <h2>Новости</h2>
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
                item.imageUrl ? '' : ' news-feed__card--no-image'
              }`}
              key={item.id}
            >
              {item.imageUrl && (
                <img
                  className="news-feed__image"
                  src={`${API_URL}${item.imageUrl}`}
                  alt=""
                />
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
          ))}
        </div>
      )}
    </div>
  );
}