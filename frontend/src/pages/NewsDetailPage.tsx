import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { fetchPublishedNews } from '../features/news/api';
import type { NewsItem } from '../features/news/types';
import './NewsDetailPage.css';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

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

function collageClassName(imageCount: number) {
  if (imageCount === 1) return 'news-detail-page__collage--single';
  if (imageCount === 2) return 'news-detail-page__collage--two';
  if (imageCount === 3) return 'news-detail-page__collage--three';
  return 'news-detail-page__collage--many';
}

export function NewsDetailPage() {
  const { newsId } = useParams();
  const location = useLocation();
  const routeNews = (location.state as { news?: NewsItem } | null)?.news;
  const matchingRouteNews =
    routeNews && routeNews.id === newsId ? routeNews : null;

  const [news, setNews] = useState<NewsItem | null>(matchingRouteNews);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [activePhotoIndex, setActivePhotoIndex] = useState<number | null>(null);
  const viewerRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    let active = true;

    setHasError(false);

    if (matchingRouteNews) {
      setNews(matchingRouteNews);
      setIsLoading(false);

      return () => {
        active = false;
      };
    }

    setNews(null);
    setIsLoading(true);

    fetchPublishedNews()
      .then((items) => {
        if (!active) return;

        setNews(items.find((item) => item.id === newsId) ?? null);
      })
      .catch(() => {
        if (active) setHasError(true);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [newsId, location.key, matchingRouteNews]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;

    if (activePhotoIndex !== null && !viewer.open) {
      viewer.showModal();
    } else if (activePhotoIndex === null && viewer.open) {
      viewer.close();
    }
  }, [activePhotoIndex]);

  const photoCount = news?.imageUrls.length ?? 0;

  const showPreviousPhoto = () => {
    if (photoCount < 2 || activePhotoIndex === null) return;

    setActivePhotoIndex(
      (activePhotoIndex - 1 + photoCount) % photoCount,
    );
  };

  const showNextPhoto = () => {
    if (photoCount < 2 || activePhotoIndex === null) return;

    setActivePhotoIndex((activePhotoIndex + 1) % photoCount);
  };

  const closeOnBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) {
      setActivePhotoIndex(null);
    }
  };

  if (isLoading) {
    return (
      <main className="news-detail-page">
        <p className="news-detail-page__message">Загружаем новость…</p>
      </main>
    );
  }

  if (hasError) {
    return (
      <main className="news-detail-page">
        <Link className="news-detail-page__back" to="/news">
          ← Ко всем новостям
        </Link>
        <p className="news-detail-page__message">
          Не удалось загрузить новость. Попробуйте обновить страницу.
        </p>
      </main>
    );
  }

  if (!news) {
    return (
      <main className="news-detail-page">
        <Link className="news-detail-page__back" to="/news">
          ← Ко всем новостям
        </Link>
        <p className="news-detail-page__message">Новость не найдена.</p>
      </main>
    );
  }

  return (
    <main className="news-detail-page">
      <Link className="news-detail-page__back" to="/news">
        ← Ко всем новостям
      </Link>

      {photoCount > 0 && (
        <section
          className={`news-detail-page__collage ${collageClassName(photoCount)}`}
          aria-label="Фотографии новости"
        >
          {news.imageUrls.map((imageUrl, index) => (
            <button
              key={`${news.id}-image-${index}`}
              type="button"
              className="news-detail-page__collage-photo"
              aria-label={`Открыть фото ${index + 1} из ${photoCount}`}
              onClick={() => setActivePhotoIndex(index)}
            >
              <img
                src={imageSource(imageUrl)}
                alt={`Фото ${index + 1} к новости «${news.title}»`}
              />
            </button>
          ))}
        </section>
      )}

      <article className="news-detail-page__article">
        {news.publishedAt && (
          <time>
            {new Intl.DateTimeFormat('ru-RU', {
              dateStyle: 'long',
            }).format(new Date(news.publishedAt))}
          </time>
        )}

        <h1>{news.title}</h1>
        <p>{news.content}</p>
      </article>

      <dialog
        ref={viewerRef}
        className="news-detail-page__viewer"
        aria-label="Просмотр фотографии"
        onClose={() => setActivePhotoIndex(null)}
        onClick={closeOnBackdrop}
      >
        {activePhotoIndex !== null && (
          <div className="news-detail-page__viewer-content">
            <button
              type="button"
              className="news-detail-page__viewer-close"
              aria-label="Закрыть фото"
              onClick={() => setActivePhotoIndex(null)}
            >
              ×
            </button>

            <img
              className="news-detail-page__viewer-image"
              src={imageSource(news.imageUrls[activePhotoIndex])}
              alt={`Фото ${activePhotoIndex + 1} к новости «${news.title}»`}
            />

            {photoCount > 1 && (
              <>
                <button
                  type="button"
                  className="news-detail-page__viewer-arrow news-detail-page__viewer-arrow--left"
                  aria-label="Предыдущее фото"
                  onClick={showPreviousPhoto}
                >
                  ‹
                </button>

                <button
                  type="button"
                  className="news-detail-page__viewer-arrow news-detail-page__viewer-arrow--right"
                  aria-label="Следующее фото"
                  onClick={showNextPhoto}
                >
                  ›
                </button>

                <span className="news-detail-page__viewer-count">
                  {activePhotoIndex + 1} / {photoCount}
                </span>
              </>
            )}
          </div>
        )}
      </dialog>
    </main>
  );
}