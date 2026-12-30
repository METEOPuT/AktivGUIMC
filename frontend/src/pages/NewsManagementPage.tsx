import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';

import {
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';

import { useAuth } from '../context/AuthContext';

import {
  deleteNews,
  fetchManagedNews,
  saveNews,
  setNewsFeatured,
} from '../features/news/api';

import type {
  ImageCrop,
  NewsItem,
  NewsStatus,
} from '../features/news/types';

import {
  imageSource,
  NewsCard,
  type NewsCardData,
} from '../features/news/NewsFeed';

import { NewsCropEditor } from '../features/news/NewsCropEditor';
import { NewsArticle } from './NewsDetailPage';

import './NewsManagementPage.css';

interface DraftPhoto {
  id: string;
  url: string;
  file?: File;
  crop: ImageCrop | null;
}

const statusNames: Record<NewsStatus, string> = {
  DRAFT: 'Черновик',
  SCHEDULED: 'Отложена',
  PUBLISHED: 'Опубликована',
};

const tabs: Array<{
  value: NewsStatus | 'ALL';
  label: string;
}> = [
  { value: 'ALL', label: 'Все' },
  { value: 'DRAFT', label: 'Черновики' },
  { value: 'SCHEDULED', label: 'Отложенные' },
  { value: 'PUBLISHED', label: 'Опубликованные' },
];

function toLocalInput(value: string | null) {
  if (!value) return '';

  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;

  return new Date(date.getTime() - offset)
    .toISOString()
    .slice(0, 16);
}

function displayDate(value: string | null) {
  if (!value) return '—';

  return new Intl.DateTimeFormat('ru-RU', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

export function NewsManagementPage() {
  const { isAuthenticated } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const objectUrls = useRef(new Set<string>());
  const previewScroll = useRef<number | null>(null);

  const [news, setNews] = useState<NewsItem[]>([]);
  const [editing, setEditing] = useState<NewsItem | null>(null);

  const [activeTab, setActiveTab] =
    useState<NewsStatus | 'ALL'>('ALL');

  const [photos, setPhotos] = useState<DraftPhoto[]>([]);
  const [activeCropId, setActiveCropId] =
    useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');

  const [publishAt, setPublishAt] = useState('');
  const [publishMode, setPublishMode] =
    useState<NewsStatus>('DRAFT');

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const isFullPreview =
    searchParams.get('preview') === '1';

  const reload = useCallback(async () => {
    setIsLoading(true);

    try {
      setNews(await fetchManagedNews());
      setError('');
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Не удалось загрузить новости',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      void reload();
    }
  }, [reload, isAuthenticated]);

  useEffect(() => {
    const urls = objectUrls.current;

    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  useEffect(() => {
    if (isFullPreview) {
      window.scrollTo(0, 0);
    } else if (previewScroll.current !== null) {
      window.scrollTo(0, previewScroll.current);
      previewScroll.current = null;
    }
  }, [isFullPreview]);

  const releasePhotos = () => {
    objectUrls.current.forEach((url) =>
      URL.revokeObjectURL(url),
    );

    objectUrls.current.clear();
  };

  const featuredNews = news
    .filter(
      (item) =>
        item.status === 'PUBLISHED' && item.isFeatured,
    )
    .sort(
      (a, b) => a.featuredOrder - b.featuredOrder,
    );

  const featuredCount = featuredNews.length;

  const filteredNews = news.filter(
    (item) =>
      activeTab === 'ALL' || item.status === activeTab,
  );

  const previewDate =
    publishMode === 'SCHEDULED' &&
    publishAt &&
    Number.isFinite(new Date(publishAt).getTime())
      ? new Date(publishAt).toISOString()
      : editing?.publishedAt ?? new Date().toISOString();

  const previewItem: NewsCardData = {
    id: 'preview',
    title: title.trim() || 'Заголовок новости',
    excerpt: excerpt.trim() || null,
    content:
      content.trim() ||
      'Полный текст новости появится здесь.',
    imageUrls: photos.map((photo) => photo.url),
    imageCrops: photos.map((photo) => photo.crop),
    publishedAt: previewDate,
  };

  const clearForm = () => {
    releasePhotos();

    setEditing(null);
    setPhotos([]);
    setActiveCropId(null);
    setTitle('');
    setExcerpt('');
    setContent('');
    setPublishAt('');
    setPublishMode('DRAFT');
    setError('');
    setSuccess('');
  };

  const startEditing = (item: NewsItem) => {
    releasePhotos();

    setEditing(item);

    setPhotos(
      item.imageUrls.map((url, index) => ({
        id: `${item.id}-${index}`,
        url,
        crop: item.imageCrops?.[index] ?? null,
      })),
    );

    setActiveCropId(null);
    setTitle(item.title);
    setExcerpt(item.excerpt ?? '');
    setContent(item.content);
    setPublishAt(toLocalInput(item.publishAt));
    setPublishMode(item.status);
    setError('');
    setSuccess('');

    document
      .querySelector('.news-admin__editor')
      ?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
  };

  const addImages = (files: FileList | null) => {
    if (!files) return;

    setError('');

    const selected = Array.from(files);
    const availableCount = Math.max(
      0,
      10 - photos.length,
    );

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
    ];

    const validFiles = selected.filter(
      (file) =>
        allowedTypes.includes(file.type) &&
        file.size <= 5 * 1024 * 1024,
    );

    if (validFiles.length !== selected.length) {
      setError(
        'Разрешены JPG, PNG, GIF и WEBP размером до 5 МБ.',
      );
    }

    if (validFiles.length > availableCount) {
      setError(
        'У новости может быть не больше 10 фотографий.',
      );
    }

    const added = validFiles
      .slice(0, availableCount)
      .map((file) => {
        const url = URL.createObjectURL(file);

        objectUrls.current.add(url);

        return {
          id: url,
          url,
          file,
          crop: null,
        } satisfies DraftPhoto;
      });

    setPhotos((current) => [...current, ...added]);

    if (added.length > 0) {
      setActiveCropId(added[0].id);
    }
  };

  const removePhoto = (id: string) => {
    const photo = photos.find((item) => item.id === id);

    if (photo?.file) {
      URL.revokeObjectURL(photo.url);
      objectUrls.current.delete(photo.url);
    }

    setPhotos((current) =>
      current.filter((item) => item.id !== id),
    );

    if (activeCropId === id) {
      setActiveCropId(null);
    }
  };

  const changeCrop = (
    id: string,
    crop: ImageCrop | null,
  ) => {
    setPhotos((current) =>
      current.map((photo) =>
        photo.id === id
          ? { ...photo, crop }
          : photo,
      ),
    );
  };

  const openPreview = () => {
    previewScroll.current = window.scrollY;

    const next = new URLSearchParams(searchParams);
    next.set('preview', '1');

    setSearchParams(next, {
      state: { smmNewsPreview: true },
    });
  };

  const closePreview = () => {
    const state = location.state as {
      smmNewsPreview?: boolean;
    } | null;

    if (state?.smmNewsPreview) {
      navigate(-1);
      return;
    }

    const next = new URLSearchParams(searchParams);
    next.delete('preview');

    setSearchParams(next, { replace: true });
  };

  const toggleFeatured = async (item: NewsItem) => {
    try {
      await setNewsFeatured(
        item.id,
        !item.isFeatured,
      );

      await reload();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Не удалось изменить витрину',
      );
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();

    setError('');
    setSuccess('');

    if (publishMode === 'SCHEDULED' && !publishAt) {
      setError('Укажите дату и время публикации.');
      return;
    }

    const existingPhotos = photos.filter(
      (photo) => !photo.file,
    );

    const newPhotos = photos.filter(
      (photo) => photo.file,
    );

    const orderedPhotos = [
      ...existingPhotos,
      ...newPhotos,
    ];

    const data = new FormData();

    data.set('title', title.trim());
    data.set('excerpt', excerpt.trim());
    data.set('content', content.trim());
    data.set('status', publishMode);

    if (publishMode === 'SCHEDULED') {
      data.set(
        'publishAt',
        new Date(publishAt).toISOString(),
      );
    }

    if (editing) {
      data.set(
        'keepImageUrls',
        JSON.stringify(
          existingPhotos.map((photo) => photo.url),
        ),
      );
    }

    data.set(
      'imageCrops',
      JSON.stringify(
        orderedPhotos.map((photo) => photo.crop),
      ),
    );

    for (const photo of newPhotos) {
      if (photo.file) {
        data.append('images', photo.file);
      }
    }

    setIsSaving(true);

    try {
      await saveNews(data, editing?.id);

      const message = editing
        ? 'Изменения сохранены.'
        : 'Новость сохранена.';

      clearForm();
      setSuccess(message);

      await reload();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Не удалось сохранить новость',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const removeNews = async (item: NewsItem) => {
    if (
      !window.confirm(
        `Удалить новость «${item.title}»?`,
      )
    ) {
      return;
    }

    try {
      await deleteNews(item.id);

      if (editing?.id === item.id) {
        clearForm();
      }

      await reload();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Не удалось удалить новость',
      );
    }
  };

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (isFullPreview) {
    return (
      <NewsArticle
        news={previewItem}
        onBack={closePreview}
        backLabel="Вернуться к редактированию"
        isPreview
      />
    );
  }

  return (
    <main className="news-admin">
      <header className="news-admin__header">
        <div>
          <h1>Новости и публикации</h1>
          <p>
            Создавайте новости, планируйте публикации
            и управляйте лентой.
          </p>
        </div>
      </header>

      <div className="news-admin__layout">
        {/* Предпросмотр на всю ширину */}

        <section className="news-admin__live-preview">
          <div className="news-admin__section-title">
            <h2>Предпросмотр</h2>

            <button
              type="button"
              className="news-admin__text-button"
              onClick={openPreview}
            >
              Открыть полную новость →
            </button>
          </div>

          <div className="news-feed">
            <NewsCard
              item={previewItem}
              onOpen={openPreview}
            />
          </div>
        </section>

        {/* Редактор */}

        <section className="news-admin__editor">
          <div className="news-admin__section-title">
            <h2>
              {editing
                ? 'Редактирование новости'
                : 'Создать новость'}
            </h2>

            {editing && (
              <button
                type="button"
                className="news-admin__text-button"
                onClick={clearForm}
              >
                Отменить
              </button>
            )}
          </div>

          <form onSubmit={submit}>
            <label className="news-admin__field">
              Заголовок

              <input
                required
                maxLength={180}
                value={title}
                onChange={(event) =>
                  setTitle(event.target.value)
                }
                placeholder="О чём эта новость?"
              />
            </label>

            <label className="news-admin__field">
              Краткое описание

              <textarea
                maxLength={500}
                rows={3}
                value={excerpt}
                onChange={(event) =>
                  setExcerpt(event.target.value)
                }
                placeholder="Текст для карточки новости"
              />
            </label>

            <label className="news-admin__field">
              Текст новости

              <textarea
                required
                rows={9}
                value={content}
                onChange={(event) =>
                  setContent(event.target.value)
                }
                placeholder="Расскажите подробности"
              />
            </label>

            <label className="news-admin__field">
              Фотографии

              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                onChange={(event) => {
                  addImages(event.target.files);
                  event.target.value = '';
                }}
              />

              <small>
                {photos.length}/10 фотографий.
                До 5 МБ каждая.
              </small>
            </label>

            {photos.length > 0 && (
              <div className="news-admin__photos">
                {photos.map((photo, index) => (
                  <div
                    key={photo.id}
                    className="news-admin__photo"
                  >
                    <div className="news-admin__photo-heading">
                      <img
                        src={imageSource(photo.url)}
                        alt={`Фото ${index + 1}`}
                      />

                      <div>
                        <strong>
                          Фото {index + 1}
                        </strong>

                        <span>
                          {photo.crop
                            ? 'Кадр настроен'
                            : 'Автоматический кадр'}
                        </span>
                      </div>

                      <button
                        type="button"
                        className="news-admin__text-button"
                        onClick={() =>
                          setActiveCropId(
                            activeCropId === photo.id
                              ? null
                              : photo.id,
                          )
                        }
                      >
                        {activeCropId === photo.id
                          ? 'Свернуть'
                          : 'Кадрировать'}
                      </button>

                      <button
                        type="button"
                        className="news-admin__remove-photo"
                        onClick={() =>
                          removePhoto(photo.id)
                        }
                      >
                        Удалить
                      </button>
                    </div>

                    {activeCropId === photo.id && (
                      <div className="news-admin__crop-editor">
                        <p>
                          Перемещайте рамку и
                          меняйте масштаб кадра 16:9.
                        </p>

                        <NewsCropEditor
                          url={photo.url}
                          crop={photo.crop}
                          onChange={(crop) =>
                            changeCrop(photo.id, crop)
                          }
                        />

                        <button
                          type="button"
                          className="news-admin__crop-confirm"
                          onClick={() =>
                            setActiveCropId(null)
                          }
                        >
                          Готово
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="news-admin__publish-row">
              <label className="news-admin__field">
                Публикация

                <select
                  value={publishMode}
                  onChange={(event) =>
                    setPublishMode(
                      event.target.value as NewsStatus,
                    )
                  }
                >
                  <option value="DRAFT">
                    Сохранить как черновик
                  </option>

                  <option value="PUBLISHED">
                    Опубликовать сейчас
                  </option>

                  <option value="SCHEDULED">
                    Запланировать
                  </option>
                </select>
              </label>

              {publishMode === 'SCHEDULED' && (
                <label className="news-admin__field">
                  Дата и время

                  <input
                    type="datetime-local"
                    required
                    value={publishAt}
                    onChange={(event) =>
                      setPublishAt(event.target.value)
                    }
                  />
                </label>
              )}
            </div>

            {error && (
              <p className="news-admin__message news-admin__message--error">
                {error}
              </p>
            )}

            {success && (
              <p className="news-admin__message">
                {success}
              </p>
            )}

            <button
              type="submit"
              className="news-admin__submit"
              disabled={isSaving}
            >
              {isSaving
                ? 'Сохраняю…'
                : editing
                  ? 'Сохранить изменения'
                  : 'Сохранить новость'}
            </button>
          </form>
        </section>

        {/* Публикации */}

        <section className="news-admin__list-section">
          <div className="news-admin__section-title">
            <div>
              <h2>Публикации</h2>

              <p className="news-admin__showcase-count">
                Витрина главной: {featuredCount}/3
              </p>
            </div>

            <button
              type="button"
              className="news-admin__text-button"
              onClick={() => void reload()}
            >
              Обновить
            </button>
          </div>

          <div className="news-admin__tabs">
            {tabs.map((tab) => (
              <button
                key={tab.value}
                type="button"
                className={
                  activeTab === tab.value
                    ? 'is-active'
                    : ''
                }
                onClick={() => setActiveTab(tab.value)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <section className="news-admin__showcase">
            <div className="news-admin__showcase-heading">
              <h3>Витрина главной</h3>

              <strong>{featuredCount}/3</strong>
            </div>

            {featuredCount === 0 ? (
              <p className="news-admin__empty">
                Новости ещё не выбраны.
              </p>
            ) : (
              <div className="news-admin__showcase-items">
                {featuredNews.map((item) => (
                  <div
                    className="news-admin__showcase-item"
                    key={item.id}
                  >
                    {item.imageUrls[0] && (
                      <img
                        src={imageSource(item.imageUrls[0])}
                        alt=""
                      />
                    )}

                    <span>{item.title}</span>

                    <button
                      type="button"
                      onClick={() =>
                        void toggleFeatured(item)
                      }
                    >
                      Снять
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {isLoading ? (
            <p className="news-admin__empty">
              Загружаю новости…
            </p>
          ) : filteredNews.length === 0 ? (
            <p className="news-admin__empty">
              В этом разделе пока нет новостей.
            </p>
          ) : (
            <div className="news-admin__items">
              {filteredNews.map((item) => (
                <article
                  className={`news-admin__item${
                    item.imageUrls.length === 0
                      ? ' news-admin__item--no-image'
                      : ''
                  }`}
                  key={item.id}
                >
                  {item.imageUrls[0] && (
                    <img
                      className="news-admin__item-image"
                      src={imageSource(item.imageUrls[0])}
                      alt=""
                    />
                  )}

                  <div className="news-admin__item-body">
                    <div className="news-admin__item-meta">
                      <span
                        className={`news-admin__status news-admin__status--${item.status.toLowerCase()}`}
                      >
                        {statusNames[item.status]}
                      </span>

                      <time>
                        {item.status === 'SCHEDULED'
                          ? displayDate(item.publishAt)
                          : displayDate(
                              item.publishedAt ??
                                item.updatedAt,
                            )}
                      </time>
                    </div>

                    <h3>{item.title}</h3>

                    <p>{item.excerpt || item.content}</p>

                    <div className="news-admin__item-actions">
                      <button
                        type="button"
                        onClick={() => startEditing(item)}
                      >
                        Редактировать
                      </button>

                      {item.status === 'PUBLISHED' && (
                        <button
                          type="button"
                          className={
                            item.isFeatured
                              ? 'is-featured'
                              : ''
                          }
                          disabled={
                            !item.isFeatured &&
                            featuredCount >= 3
                          }
                          onClick={() =>
                            void toggleFeatured(item)
                          }
                        >
                          {item.isFeatured
                            ? 'Снять с витрины'
                            : 'На витрину'}
                        </button>
                      )}

                      <button
                        type="button"
                        className="is-danger"
                        onClick={() =>
                          void removeNews(item)
                        }
                      >
                        Удалить
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}