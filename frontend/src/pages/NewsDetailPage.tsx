import {
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';

import { fetchPublishedNews } from '../features/news/api';
import type { NewsItem } from '../features/news/types';

import {
  imageSource,
  NewsMediaIcon,
} from '../features/news/NewsFeed';

import './NewsDetailPage.css';

type NewsArticleData = Pick<
  NewsItem,
  'id' | 'title' | 'content' | 'imageUrls' | 'publishedAt'
>;

export function NewsDetailPage() {
  const { newsId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [news, setNews] = useState<NewsItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const origin = location.state as {
    fromNewsFeed?: boolean;
    from?: string;
  } | null;

  useEffect(() => {
    let active = true;

    window.scrollTo(0, 0);

    setLoading(true);
    setError(false);
    setNews(null);

    fetchPublishedNews()
      .then((items) => {
        if (active) {
          setNews(
            items.find((item) => item.id === newsId) ?? null,
          );
        }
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
  }, [newsId]);

  const goBack = () => {
    if (origin?.fromNewsFeed) {
      navigate(-1);
    } else {
      navigate('/news', { replace: true });
    }
  };

  const backLabel =
    origin?.from === '/'
      ? 'На главную'
      : 'Ко всем новостям';

  if (loading || error || !news) {
    return (
      <main className="news-detail-page">
        <button
          type="button"
          className="news-detail-page__back"
          onClick={goBack}
        >
          <NewsMediaIcon direction="left" />
          {backLabel}
        </button>

        <p className="news-detail-page__message">
          {loading
            ? 'Загружаем новость…'
            : error
              ? 'Не удалось загрузить новость.'
              : 'Новость не найдена.'}
        </p>
      </main>
    );
  }

  return (
    <NewsArticle
      key={news.id}
      news={news}
      onBack={goBack}
      backLabel={backLabel}
    />
  );
}

export function NewsArticle({
  news,
  onBack,
  backLabel,
  isPreview = false,
}: {
  news: NewsArticleData;
  onBack: () => void;
  backLabel: string;
  isPreview?: boolean;
}) {
  const [activePhoto, setActivePhoto] =
    useState<number | null>(null);

  const photoCount = news.imageUrls.length;
  const viewerRef = useRef<HTMLDialogElement>(null);

  const isViewerOpen = activePhoto !== null;

  useEffect(() => {
    const viewer = viewerRef.current;

    if (!viewer) return;

    if (isViewerOpen && !viewer.open) {
      viewer.showModal();
    }

    if (!isViewerOpen && viewer.open) {
      viewer.close();
    }

    if (!isViewerOpen) return;

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isViewerOpen]);

  const showPrevious = () => {
    setActivePhoto((current) =>
      current === null || photoCount < 2
        ? current
        : (current - 1 + photoCount) % photoCount,
    );
  };

  const showNext = () => {
    setActivePhoto((current) =>
      current === null || photoCount < 2
        ? current
        : (current + 1) % photoCount,
    );
  };

  return (
    <main className="news-detail-page">
      <div className="news-detail-page__toolbar">
        <button
          type="button"
          className="news-detail-page__back"
          onClick={onBack}
        >
          <NewsMediaIcon direction="left" />
          {backLabel}
        </button>

        {isPreview && (
          <span className="news-detail-page__preview-label">
            Предпросмотр новости
          </span>
        )}
      </div>

      {photoCount > 0 && (
        <section
          className={`news-detail-page__collage news-detail-page__collage--${
            photoCount === 1
              ? 'single'
              : photoCount === 2
                ? 'two'
                : photoCount === 3
                  ? 'three'
                  : 'many'
          }`}
          aria-label="Фотографии новости"
        >
          {news.imageUrls.map((url, index) => (
            <button
              key={`${news.id}-photo-${index}`}
              type="button"
              className="news-detail-page__collage-photo"
              onClick={() => setActivePhoto(index)}
              aria-label={`Открыть фото ${index + 1}`}
            >
              <img
                src={imageSource(url)}
                alt={`Фото ${index + 1} к новости «${news.title}»`}
              />
            </button>
          ))}
        </section>
      )}

      <article className="news-detail-page__article">
        {news.publishedAt && (
          <time dateTime={news.publishedAt}>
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
        onClose={() => setActivePhoto(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            setActivePhoto(null);
          }
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowLeft') {
            showPrevious();
          }

          if (event.key === 'ArrowRight') {
            showNext();
          }
        }}
      >
        {activePhoto !== null && (
          <>
            <button
              type="button"
              className="news-media-button news-detail-page__viewer-close"
              aria-label="Закрыть фото"
              onClick={() => setActivePhoto(null)}
              autoFocus
            >
              <NewsMediaIcon direction="close" />
            </button>

            <div className="news-detail-page__viewer-stage">
              <img
                className="news-detail-page__viewer-image"
                src={imageSource(news.imageUrls[activePhoto])}
                alt={`Фото ${activePhoto + 1} из ${photoCount}`}
              />
            </div>

            {photoCount > 1 && (
              <>
                <button
                  type="button"
                  className="news-media-button news-detail-page__viewer-arrow news-detail-page__viewer-arrow--left"
                  aria-label="Предыдущее фото"
                  onClick={showPrevious}
                >
                  <NewsMediaIcon direction="left" />
                </button>

                <button
                  type="button"
                  className="news-media-button news-detail-page__viewer-arrow news-detail-page__viewer-arrow--right"
                  aria-label="Следующее фото"
                  onClick={showNext}
                >
                  <NewsMediaIcon direction="right" />
                </button>

                <span className="news-detail-page__viewer-count">
                  {activePhoto + 1} / {photoCount}
                </span>
              </>
            )}
          </>
        )}
      </dialog>
    </main>
  );
}