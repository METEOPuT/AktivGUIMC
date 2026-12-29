import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { deleteNews, fetchManagedNews, saveNews } from '../features/news/api';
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
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState('');
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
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
      setNews(
        await fetchManagedNews(activeTab === 'ALL' ? undefined : activeTab),
      );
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
  }, [activeTab]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const clearForm = () => {
    setEditing(null);
    setTitle('');
    setExcerpt('');
    setContent('');
    setPublishAt('');
    setPublishMode('DRAFT');
    setImage(null);
    setImagePreview('');
    setRemoveExistingImage(false);
    setSuccess('');
  };

  const startEditing = (item: NewsItem) => {
    setEditing(item);
    setTitle(item.title);
    setExcerpt(item.excerpt ?? '');
    setContent(item.content);
    setPublishAt(toLocalInput(item.publishAt));
    setPublishMode(item.status);
    setImage(null);
    setRemoveExistingImage(false);
    setImagePreview(item.imageUrl ? `${API_URL}${item.imageUrl}` : '');
    setError('');
    setSuccess('');

    document
      .querySelector('.news-admin__editor')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const onImageChange = (file?: File) => {
    setImage(file ?? null);
    setRemoveExistingImage(false);
    setImagePreview(file ? URL.createObjectURL(file) : '');
  };

  const sortedNews = useMemo(() => news, [news]);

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

    if (image) {
      data.set('image', image);
    }

    if (removeExistingImage) {
      data.set('removeImage', 'true');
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

            <div className="news-admin__image-row">
              <label className="news-admin__field">
                Фотография
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={(event) =>
                    onImageChange(event.target.files?.[0])
                  }
                />
                <small>JPG, PNG, WEBP или GIF, до 5 МБ.</small>
              </label>

              {imagePreview && (
                <div className="news-admin__preview-wrap">
                  <img
                    className="news-admin__preview"
                    src={imagePreview}
                    alt="Предпросмотр фотографии новости"
                  />
                  <button
                    type="button"
                    className="news-admin__text-button"
                    onClick={() => {
                      setImage(null);
                      setImagePreview('');
                      setRemoveExistingImage(Boolean(editing?.imageUrl));
                    }}
                  >
                    Убрать фотографию
                  </button>
                </div>
              )}
            </div>

            <div className="news-admin__publish-row">
              <label className="news-admin__field">
                Публикация
                <select
                  value={publishMode}
                  onChange={(event) =>
                    setPublishMode(
                      event.target.value as typeof publishMode,
                    )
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
            <h2>Публикации</h2>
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
                  {item.imageUrl && (
                    <img
                      src={`${API_URL}${item.imageUrl}`}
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