import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  deleteNews,
  fetchManagedNews,
  saveNews,
  setNewsFeatured,
} from '../features/news/api';
import type { NewsItem, NewsStatus } from '../features/news/types';
import './NewsManagementPage.css';

const API_URL = 'http://localhost:3000';

const statusNames: Record<NewsStatus, string> = {
  DRAFT: 'Черновик',
  SCHEDULED: 'Отложена',
  PUBLISHED: 'Опубликована',
};

const tabs: Array<{ value: NewsStatus | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'Все' },
  { value: 'DRAFT', label: 'Черновики' },
  { value: 'SCHEDULED', label: 'Отложенные' },
  { value: 'PUBLISHED', label: 'Опубликованные' },
];

function toLocalInput(value: string | null) {
  if (!value) return '';

  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;

  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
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

  const [news, setNews] = useState<NewsItem[]>([]);
  const [activeTab, setActiveTab] = useState<NewsStatus | 'ALL'>('ALL');
  const [editing, setEditing] = useState<NewsItem | null>(null);
  const [keptImageUrls, setKeptImageUrls] = useState<string[]>([]);
  const [newImages, setNewImages] = useState<File[]>([]);
  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [publishAt, setPublishAt] = useState('');
  const [publishMode, setPublishMode] = useState<
    'DRAFT' | 'PUBLISHED' | 'SCHEDULED'
  >('DRAFT');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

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
    void reload();
  }, [reload]);

  const featuredNews = news
    .filter((item) => item.status === 'PUBLISHED' && item.isFeatured)
    .sort((a, b) => a.featuredOrder - b.featuredOrder);

  const featuredCount = featuredNews.length;

  const sortedNews = useMemo(
    () => news.filter((item) => activeTab === 'ALL' || item.status === activeTab),
    [news, activeTab],
  );

  const clearForm = () => {
    setEditing(null);
    setKeptImageUrls([]);
    setNewImages([]);
    setTitle('');
    setExcerpt('');
    setContent('');
    setPublishAt('');
    setPublishMode('DRAFT');
    setSuccess('');
  };

  const startEditing = (item: NewsItem) => {
    setEditing(item);
    setKeptImageUrls([...item.imageUrls]);
    setNewImages([]);
    setTitle(item.title);
    setExcerpt(item.excerpt ?? '');
    setContent(item.content);
    setPublishAt(toLocalInput(item.publishAt));
    setPublishMode(item.status);
    setError('');
    setSuccess('');

    document
      .querySelector('.news-admin__editor')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const addImages = (files: FileList | null) => {
    if (!files) return;

    const selected = Array.from(files);
    const availableCount = Math.max(
      0,
      10 - keptImageUrls.length - newImages.length,
    );

    if (selected.length > availableCount) {
      setError('У новости может быть не больше 10 фотографий.');
    }

    setNewImages((current) => [
      ...current,
      ...selected.slice(0, availableCount),
    ]);
  };

  const toggleFeatured = async (item: NewsItem) => {
    setError('');

    try {
      await setNewsFeatured(item.id, !item.isFeatured);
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

    const data = new FormData();
    data.set('title', title.trim());
    data.set('excerpt', excerpt.trim());
    data.set('content', content.trim());
    data.set('status', publishMode);

    if (publishMode === 'SCHEDULED') {
      data.set('publishAt', new Date(publishAt).toISOString());
    }

    if (editing) {
      data.set('keepImageUrls', JSON.stringify(keptImageUrls));
    }

    for (const file of newImages) {
      data.append('images', file);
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

  const remove = async (item: NewsItem) => {
    if (!window.confirm(`Удалить новость «${item.title}»?`)) return;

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

  return (
    <main className="news-admin">
      <header className="news-admin__header">
        <div>
          <span className="news-admin__eyebrow">ПАНЕЛЬ УПРАВЛЕНИЯ</span>
          <h1>Новости и публикации</h1>
          <p>Создавайте новости, планируйте публикации и управляйте лентой.</p>
        </div>

        <button
          type="button"
          className="news-admin__new"
          onClick={clearForm}
        >
          ＋ Новая новость
        </button>
      </header>

      <div className="news-admin__layout">
        <section className="news-admin__editor">
          <div className="news-admin__section-title">
            <h2>{editing ? 'Редактирование новости' : 'Создать новость'}</h2>

            {editing && (
              <button
                type="button"
                className="news-admin__text-button"
                onClick={clearForm}
              >
                Отменить редактирование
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
                onChange={(event) => setTitle(event.target.value)}
                placeholder="О чём эта новость?"
              />
            </label>

            <label className="news-admin__field">
              Краткое описание
              <textarea
                maxLength={500}
                rows={3}
                value={excerpt}
                onChange={(event) => setExcerpt(event.target.value)}
                placeholder="Короткий текст для карточки новости"
              />
            </label>

            <label className="news-admin__field">
              Текст новости
              <textarea
                required
                rows={9}
                value={content}
                onChange={(event) => setContent(event.target.value)}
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
              <small>До 10 фотографий, каждая до 5 МБ.</small>
            </label>

            {editing && keptImageUrls.length > 0 && (
              <div className="news-admin__photo-list">
                <strong>Сохранённые фотографии</strong>

                {keptImageUrls.map((imageUrl) => (
                  <div className="news-admin__photo-item" key={imageUrl}>
                    <img src={`${API_URL}${imageUrl}`} alt="" />

                    <button
                      type="button"
                      onClick={() =>
                        setKeptImageUrls((current) =>
                          current.filter((url) => url !== imageUrl),
                        )
                      }
                    >
                      Убрать
                    </button>
                  </div>
                ))}
              </div>
            )}

            {newImages.length > 0 && (
              <div className="news-admin__photo-list">
                <strong>Новые фотографии</strong>

                {newImages.map((file, index) => (
                  <div
                    className="news-admin__new-photo"
                    key={`${file.name}-${file.lastModified}-${index}`}
                  >
                    <span>{file.name}</span>

                    <button
                      type="button"
                      onClick={() =>
                        setNewImages((current) =>
                          current.filter(
                            (_, fileIndex) => fileIndex !== index,
                          ),
                        )
                      }
                    >
                      Убрать
                    </button>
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
                    setPublishMode(event.target.value as typeof publishMode)
                  }
                >
                  <option value="DRAFT">Сохранить как черновик</option>
                  <option value="PUBLISHED">Опубликовать сейчас</option>
                  <option value="SCHEDULED">Запланировать</option>
                </select>
              </label>

              {publishMode === 'SCHEDULED' && (
                <label className="news-admin__field">
                  Дата и время
                  <input
                    required
                    type="datetime-local"
                    value={publishAt}
                    onChange={(event) => setPublishAt(event.target.value)}
                  />
                </label>
              )}
            </div>

            {error && (
              <p className="news-admin__message news-admin__message--error">
                {error}
              </p>
            )}

            {success && <p className="news-admin__message">{success}</p>}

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
              className="news-admin__refresh"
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
                className={activeTab === tab.value ? 'is-active' : ''}
                onClick={() => setActiveTab(tab.value)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <section className="news-admin__showcase">
            <div className="news-admin__showcase-heading">
              <div>
                <h3>Витрина главной</h3>
                <p>Выбери до трёх опубликованных новостей.</p>
              </div>

              <strong>{featuredCount}/3</strong>
            </div>

            {featuredNews.length === 0 ? (
              <p className="news-admin__showcase-empty">
                Пока ничего не добавлено.
              </p>
            ) : (
              <div className="news-admin__showcase-items">
                {featuredNews.map((item) => (
                  <div className="news-admin__showcase-item" key={item.id}>
                    {item.imageUrls[0] && (
                      <img src={`${API_URL}${item.imageUrls[0]}`} alt="" />
                    )}

                    <span>{item.title}</span>

                    <button
                      type="button"
                      onClick={() => void toggleFeatured(item)}
                    >
                      Снять
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {isLoading ? (
            <p className="news-admin__empty">Загружаю новости…</p>
          ) : sortedNews.length === 0 ? (
            <p className="news-admin__empty">
              В этом разделе пока нет новостей.
            </p>
          ) : (
            <div className="news-admin__items">
              {sortedNews.map((item) => (
                <article className="news-admin__item" key={item.id}>
                  {item.imageUrls[0] && (
                    <img
                      src={`${API_URL}${item.imageUrls[0]}`}
                      alt=""
                      className="news-admin__item-image"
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
                          : displayDate(item.publishedAt ?? item.updatedAt)}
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
                          className={item.isFeatured ? 'is-featured' : ''}
                          disabled={!item.isFeatured && featuredCount >= 3}
                          onClick={() => void toggleFeatured(item)}
                        >
                          {item.isFeatured
                            ? 'Снять с витрины'
                            : 'На витрину'}
                        </button>
                      )}

                      <button
                        type="button"
                        className="is-danger"
                        onClick={() => void remove(item)}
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