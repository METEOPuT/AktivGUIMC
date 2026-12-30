import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import {
  fetchEventAccess,
  fetchEvents,
  fetchManagedEventTypes,
  createEventType,
  updateEventType,
  archiveEventType,
  restoreEventType,
} from '../features/events/api';

import type {
  Event,
  EventRatingSettings,
  EventType,
  SaveEventType,
} from '../features/events/types';

import { EventCard } from '../features/events/EventCard';

import './EventManagementPage.css';

type RatingKey = keyof EventRatingSettings;

type TypeMutationResult = EventType & {
  deleted?: boolean;
};

const fields: {
  key: RatingKey;
  label: string;
  min: number;
  max: number;
}[] = [
  {
    key: 'defaultPoints',
    label: 'Базовые баллы',
    min: -100000,
    max: 100000,
  },
  {
    key: 'orgPercent',
    label: 'Организатор, %',
    min: 0,
    max: 1000,
  },
  {
    key: 'activeOrgPercent',
    label: 'Активный организатор, %',
    min: 0,
    max: 1000,
  },
  {
    key: 'authorPercent',
    label: 'Автор, %',
    min: 0,
    max: 1000,
  },
];

const initialSettings: EventRatingSettings = {
  defaultPoints: 100,
  orgPercent: 100,
  activeOrgPercent: 100,
  authorPercent: 100,
};

function TypeSettings({
  type,
  onSaved,
  onCancel,
}: {
  type?: EventType;
  onSaved: (type: TypeMutationResult) => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(type?.name ?? '');

  const [values, setValues] = useState<Record<RatingKey, string>>(
    () => ({
      defaultPoints: String(
        type?.defaultPoints ?? initialSettings.defaultPoints,
      ),

      orgPercent: String(
        type?.orgPercent ?? initialSettings.orgPercent,
      ),

      activeOrgPercent: String(
        type?.activeOrgPercent ?? initialSettings.activeOrgPercent,
      ),

      authorPercent: String(
        type?.authorPercent ?? initialSettings.authorPercent,
      ),
    }),
  );

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);

  const archived = !!type?.archivedAt;
  const unused = type?._count?.events === 0;

  async function run(
    action: () => Promise<TypeMutationResult>,
    success: string,
  ) {
    setSaving(true);
    setError(false);
    setMessage('');

    try {
      const result = await action();

      setName(result.name);

      setValues({
        defaultPoints: String(result.defaultPoints),
        orgPercent: String(result.orgPercent),
        activeOrgPercent: String(result.activeOrgPercent),
        authorPercent: String(result.authorPercent),
      });

      setMessage(
        result.deleted ? 'Удалён навсегда' : success,
      );

      onSaved(result);
    } catch (cause) {
      setError(true);

      setMessage(
        cause instanceof Error
          ? cause.message
          : 'Не удалось сохранить изменения',
      );
    } finally {
      setSaving(false);
    }
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (archived || saving) return;

    const invalidValues = fields.some(field => {
      const raw = values[field.key];
      const value = Number(raw);

      return (
        !raw.trim() ||
        !Number.isInteger(value) ||
        value < field.min ||
        value > field.max
      );
    });

    if (!name.trim() || invalidValues) {
      setError(true);
      setMessage('Проверьте название, баллы и коэффициенты');
      return;
    }

    const data: SaveEventType = {
      name: name.trim(),
      defaultPoints: Number(values.defaultPoints),
      orgPercent: Number(values.orgPercent),
      activeOrgPercent: Number(values.activeOrgPercent),
      authorPercent: Number(values.authorPercent),
    };

    await run(
      () => type
        ? updateEventType(type.id, data)
        : createEventType(data),

      type ? 'Сохранено' : 'Тип создан',
    );
  }

  function remove() {
    if (!type || saving) return;

    const question =
      `Удалить тип «${type.name}»?\n\n` +
      'Если с ним не связано ни одного мероприятия, ' +
      'он будет удалён навсегда. ' +
      'Иначе он переместится в архив, а история сохранится.';

    if (!window.confirm(question)) return;

    void run(
      () => archiveEventType(type.id),
      'Перенесён в архив',
    );
  }

  return (
    <form
      className={
        'event-admin__type' +
        (archived ? ' is-archived' : '')
      }
      onSubmit={save}
    >
      <div className="event-admin__type-heading">
        <h3>
          {type ? type.name : 'Новый тип мероприятия'}
        </h3>

        {type && (
          <span className="event-admin__type-meta">
            {archived ? 'В архиве · ' : ''}
            Мероприятий: {type._count?.events ?? 0}
          </span>
        )}
      </div>

      <label className="management__field event-admin__name">
        Название типа

        <input
          value={name}
          onChange={e => setName(e.target.value)}
          maxLength={100}
          required
          disabled={archived || saving}
        />
      </label>

      <div className="event-admin__fields">
        {fields.map(field => (
          <label
            key={field.key}
            className="management__field"
          >
            {field.label}

            <input
              type="number"
              min={field.min}
              max={field.max}
              step={1}
              required
              value={values[field.key]}
              disabled={archived || saving}
              onChange={e =>
                setValues(prev => ({
                  ...prev,
                  [field.key]: e.target.value,
                }))
              }
            />
          </label>
        ))}
      </div>

      <div className="event-admin__type-footer">
        {message && (
          <span
            className={
              error
                ? 'management__error'
                : 'management__success'
            }
            role="status"
          >
            {message}
          </span>
        )}

        {type && (!archived || unused) && (
          <button
            type="button"
            className="event-admin__archive"
            disabled={saving}
            onClick={remove}
          >
            {unused
              ? 'Удалить навсегда'
              : 'Удалить в архив'}
          </button>
        )}

        {type && archived ? (
          <button
            type="button"
            className="management__secondary-button"
            disabled={saving}
            onClick={() =>
              void run(
                () => restoreEventType(type.id),
                'Восстановлен',
              )
            }
          >
            Восстановить
          </button>
        ) : (
          <>
            {onCancel && (
              <button
                type="button"
                className="management__secondary-button"
                disabled={saving}
                onClick={onCancel}
              >
                Отмена
              </button>
            )}

            <button
              type="submit"
              className="management__button"
              disabled={saving}
            >
              {saving
                ? 'Сохранение…'
                : type
                  ? 'Сохранить'
                  : 'Создать'}
            </button>
          </>
        )}
      </div>
    </form>
  );
}

export function EventManagementPage() {
  const [types, setTypes] = useState<EventType[]>([]);
  const [events, setEvents] = useState<Event[]>([]);

  const [access, setAccess] = useState(false);
  const [canCreate, setCanCreate] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  const [search, setSearch] = useSearchParams();

  const tab =
    search.get('tab') === 'events'
      ? 'events'
      : 'settings';

  useEffect(() => {
    let active = true;

    async function load() {
      const permission = await fetchEventAccess();

      if (!active) return;

      setAccess(permission.canManage);
      setCanCreate(!!permission.activistId);

      if (!permission.canManage) return;

      const [typeList, eventList] = await Promise.all([
        fetchManagedEventTypes(),
        fetchEvents(),
      ]);

      if (active) {
        setTypes(typeList);
        setEvents(eventList);
      }
    }

    load()
      .catch((e: Error) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function updateTypeList(saved: TypeMutationResult) {
    // Полностью удалённый тип убирается из списка.
    if (saved.deleted) {
      setTypes(items =>
        items.filter(item => item.id !== saved.id),
      );

      return;
    }

    // Обновление или добавление типа.
    setTypes(items => {
      const next = items.some(item => item.id === saved.id)
        ? items.map(item =>
            item.id === saved.id ? saved : item,
          )
        : [...items, saved];

      return next.sort(
        (a, b) => a.name.localeCompare(b.name, 'ru'),
      );
    });

    // Обновляем отображаемое название типа у мероприятий.
    setEvents(items =>
      items.map(event =>
        event.type.id === saved.id
          ? {
              ...event,
              type: {
                ...event.type,
                name: saved.name,
              },
            }
          : event,
      ),
    );
  }

  const activeTypes = types.filter(
    type => !type.archivedAt,
  );

  const archivedTypes = types.filter(
    type => !!type.archivedAt,
  );

  return (
    <section className="event-admin">
      <Link
        to="/management"
        className="management__back"
      >
        ← Панель управления
      </Link>

      <header className="management__header">
        <h1>Управление мероприятиями и рейтингом</h1>
        <p>Типы мероприятий, начисления и штрафы.</p>
      </header>

      {loading ? (
        <p className="management__empty">
          Загрузка…
        </p>
      ) : error ? (
        <p className="management__error" role="alert">
          {error}
        </p>
      ) : !access ? (
        <p className="management__error">
          У вас нет права управления мероприятиями и рейтингом.
        </p>
      ) : (
        <>
          <div className="event-admin__tabs">
            <button
              type="button"
              className={tab === 'events' ? 'is-active' : ''}
              onClick={() =>
                setSearch({ tab: 'events' })
              }
            >
              Все мероприятия
            </button>

            <button
              type="button"
              className={tab === 'settings' ? 'is-active' : ''}
              onClick={() =>
                setSearch({ tab: 'settings' })
              }
            >
              Типы и рейтинг
            </button>
          </div>

          {tab === 'settings' ? (
            <section className="management__panel">
              <div className="event-admin__heading">
                <h2>Типы мероприятий</h2>

                {!creating && (
                  <button
                    type="button"
                    className="management__button"
                    onClick={() => setCreating(true)}
                  >
                    Добавить тип
                  </button>
                )}
              </div>

              <p className="event-admin__hint">
                Отрицательные базовые баллы означают штраф.
                100% — базовая стоимость.
                Изменения баллов и коэффициентов применяются
                к новым мероприятиям.
              </p>

              <div className="event-admin__types">
                {creating && (
                  <TypeSettings
                    onCancel={() => setCreating(false)}
                    onSaved={saved => {
                      updateTypeList(saved);
                      setCreating(false);
                    }}
                  />
                )}

                {activeTypes.map(type => (
                  <TypeSettings
                    key={type.id}
                    type={type}
                    onSaved={updateTypeList}
                  />
                ))}

                {!activeTypes.length && !creating && (
                  <p className="management__empty">
                    Нет активных типов мероприятий.
                  </p>
                )}
              </div>

              {archivedTypes.length > 0 && (
                <div className="event-admin__archive-section">
                  <h2>Архив типов</h2>

                  <p className="event-admin__hint">
                    Архивные типы недоступны при создании
                    мероприятия. Типы без мероприятий можно
                    удалить навсегда.
                  </p>

                  <div className="event-admin__types">
                    {archivedTypes.map(type => (
                      <TypeSettings
                        key={type.id}
                        type={type}
                        onSaved={updateTypeList}
                      />
                    ))}
                  </div>
                </div>
              )}
            </section>
          ) : (
            <>
              {canCreate && (
                <div className="event-admin__event-actions">
                  <Link
                    to="/events/create"
                    className="management__button"
                  >
                    Создать мероприятие
                  </Link>
                </div>
              )}

              <div className="event-admin__events">
                {events.map(event => (
                  <EventCard
                    key={event.id}
                    event={event}
                    management
                  />
                ))}

                {!events.length && (
                  <p className="management__empty">
                    Нет мероприятий.
                  </p>
                )}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}