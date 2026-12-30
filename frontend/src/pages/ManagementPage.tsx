import { EventManagementPage } from './EventManagementPage';
import { EventWorkspacePage } from './EventWorkspacePage';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { fetchApi } from '../api/fetchApi';
import { RowCard } from '../components/RowCard';
import { ApplicationsPage } from './ApplicationsPage';

import {
  DepartmentColorPicker,
  departmentColorStyle,
  normalizeDepartmentColor,
} from '../components/DepartmentColorPicker';

import './ManagementPage.css';
import './ManagementDepartment.css';

// Типы

interface Person {
  id: string;
  surname: string;
  name: string;
  patronymic: string | null;
}

interface ActivePerson extends Person {
  activistId: string;
  photoUrl: string | null;

  departments: {
    department: {
      id: string;
      name: string;
      color: string;
    };
  }[];
}

interface Department {
  id: string;
  name: string;
  color: string;
  leaderActivistId: string | null;

  leader: {
    id: string;
    user: Person;
  } | null;

  members: {
    userId: string;
    user: Person;
  }[];

  createdAt: string;
  updatedAt: string;
}

interface AuditLog {
  id: string;
  actorId: string | null;
  actorName: string;
  departmentIds: string[];
  departmentNames: string[];
  action: string;
  resource: string;
  resourceId: string | null;
  description: string;
  fileCount: number;
  createdAt: string;
}

interface HistoryResult {
  items: AuditLog[];
  total: number;
  page: number;
  pageSize: number;
}

interface HistoryFilters {
  departments: { id: string; name: string }[];
  actors: { actorId: string | null; actorName: string }[];
  actions: string[];
}

const actionLabels: Record<string, string> = {
  CREATE: 'Создание',
  UPDATE: 'Редактирование',
  DELETE: 'Удаление',
  UPLOAD: 'Загрузка файлов',
  LOGIN: 'Вход в систему',
  LOGOUT: 'Выход из системы',
  REGISTER: 'Подача заявки',
  APPLICATIONS: 'Обработка заявок',
  SHOWCASE: 'Изменение витрины',
  PUBLISH: 'Публикация',
};

// Вспомогательные функции

function personName(person: Person | null) {
  if (!person) return 'Не назначен';

  return [person.surname, person.name, person.patronymic]
    .filter(Boolean)
    .join(' ');
}

function initials(person: Person) {
  return (
    (person.surname[0] ?? '') +
    (person.name[0] ?? '')
  ).toUpperCase();
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetchApi(path, options);

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const message = body?.message;

    throw new Error(
      Array.isArray(message)
        ? message.join('. ')
        : typeof message === 'string'
          ? message
          : 'Не удалось выполнить запрос',
    );
  }

  return response.json() as Promise<T>;
}

function useRemote<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    setLoading(true);
    setError('');

    request<T>(path, { signal: controller.signal })
      .then((result) => {
        if (active) setData(result);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Ошибка загрузки',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [path, revision]);

  return {
    data,
    loading,
    error,
    reload: () => setRevision((value) => value + 1),
  };
}

// Иконки

type IconName =
  | 'departments'
  | 'history'
  | 'shield'
  | 'plus'
  | 'arrow'
  | 'search'
  | 'upload'
  | 'refresh'
  | 'applications'
  | 'trash'
  | 'events';

function ManagementIcon({
  name,
  size = 28,
}: {
  name: IconName;
  size?: number;
}) {
  const paths: Record<IconName, ReactNode> = {
    events: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="3" />
        <path d="M7 3v4M17 3v4M3 10h18M8 16l3 3 5-6" />
      </>
    ),

    departments: (
      <>
        <rect x="9" y="2" width="6" height="6" rx="1" />
        <rect x="2" y="16" width="6" height="6" rx="1" />
        <rect x="16" y="16" width="6" height="6" rx="1" />
        <path d="M12 8v4M5 16v-4h14v4" />
      </>
    ),

    history: (
      <>
        <path d="M3 12a9 9 0 1 1 3 6.7" />
        <path d="M3 4v8h8" />
        <path d="M12 7v5l3 2" />
      </>
    ),

    shield: (
      <>
        <path d="M12 2l8 3v6c0 5-3 9-8 11-5-2-8-6-8-11V5z" />
        <path d="M8 12l3 3 5-6" />
      </>
    ),

    applications: (
      <>
        <rect x="5" y="4" width="14" height="18" rx="2" />
        <rect
          x="9"
          y="2"
          width="6"
          height="4"
          rx="1"
          fill="var(--blue-50)"
        />
        <path d="M8 13l3 3 5-6" />
      </>
    ),

    plus: <path d="M12 5v14M5 12h14" />,

    arrow: <path d="M10 6l6 6-6 6" />,

    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="M16 16l5 5" />
      </>
    ),

    upload: (
      <>
        <path d="M12 16V3M7 8l5-5 5 5" />
        <path d="M4 16v5h16v-5" />
      </>
    ),

    refresh: (
      <>
        <path d="M20 11a8 8 0 1 0-2 6" />
        <path d="M20 4v7h-7" />
      </>
    ),

    trash: (
      <>
        <path d="M3 6h18M9 6V3h6v3" />
        <path d="M5 6l1 15h12l1-15M10 10v7M14 10v7" />
      </>
    ),
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

// Общие компоненты

function BackLink({
  to = '/management',
  label = 'Панель управления',
}: {
  to?: string;
  label?: string;
}) {
  return (
    <Link className="management__back" to={to}>
      <span>←</span>
      {label}
    </Link>
  );
}

function LoadingMessage({
  error,
  loading,
}: {
  error: string;
  loading: boolean;
}) {
  if (error) {
    return <div className="management__error">{error}</div>;
  }

  if (loading) {
    return <div className="management__empty">Загрузка…</div>;
  }

  return null;
}

// Главная страница панели управления

function ManagementHome() {
  return (
    <>
      <header className="management__header">
        <h1>Панель управления</h1>
        <p>Управление структурой и работой Актива.</p>
      </header>

      <div className="management__dashboard">
        <Link to="/management/departments" className="management__tile">
          <div className="management__tile-icon">
            <ManagementIcon name="departments" size={32} />
          </div>

          <div>
            <h2>Отделы</h2>
            <p>Руководители, состав и настройки отделов</p>
          </div>

          <span className="management__tile-arrow">
            <ManagementIcon name="arrow" />
          </span>
        </Link>

        <Link to="/management/applications" className="management__tile">
          <div className="management__tile-icon">
            <ManagementIcon name="applications" size={32} />
          </div>

          <div>
            <h2>Заявки на вступление</h2>
            <p>Рассмотрение заявок и приём новых активистов</p>
          </div>

          <span className="management__tile-arrow">
            <ManagementIcon name="arrow" />
          </span>
        </Link>

        <Link to="/management/history" className="management__tile">
          <div className="management__tile-icon">
            <ManagementIcon name="history" size={32} />
          </div>

          <div>
            <h2>История действий</h2>
            <p>Журнал активности пользователей</p>
          </div>

          <span className="management__tile-arrow">
            <ManagementIcon name="arrow" />
          </span>
        </Link>

        <Link to="/management/permissions" className="management__tile">
          <div className="management__tile-icon">
            <ManagementIcon name="shield" size={32} />
          </div>

          <div>
            <h2>Права доступа</h2>
            <p>Роли и привилегии</p>
          </div>

          <span className="management__tile-arrow">
            <ManagementIcon name="arrow" />
          </span>
        </Link>
        <Link to="/management/events" className="management__tile management__tile--large">
          <div className="management__tile-icon">
            <ManagementIcon name="events" size={32} />
          </div>
          <div>
            <h2>Управление мероприятиями и рейтингом</h2>
            <p>Стоимость мероприятий, метки активистов и начисление баллов</p>
          </div>
          <span className="management__tile-arrow">
            <ManagementIcon name="arrow" />
          </span>
        </Link>

      </div>
    </>
  );
}

// Каталог отделов

function DepartmentsPage() {
  const { data, loading, error } = useRemote<Department[]>(
    '/management/departments',
  );

  const departments = data ?? [];

  return (
    <>
      <BackLink />

      <header className="management__header management__header--row">
        <div>
          <h1>Отделы</h1>
          <p>Структура студенческой организации</p>
        </div>

        <Link to="/management/departments/new" className="management__button">
          <ManagementIcon name="plus" size={20} />
          Создать отдел
        </Link>
      </header>

      <LoadingMessage loading={loading} error={error} />

      {!loading && !error && (
        <div className="department-grid">
          {departments.map((department) => (
            <Link
              key={department.id}
              to={`/management/departments/${department.id}`}
              className="department-card"
              style={departmentColorStyle(department.color)}
            >
              <div className="department-card__top">
                <div className="department-card__icon">
                  <ManagementIcon name="departments" />
                </div>

                <ManagementIcon name="arrow" size={22} />
              </div>

              <h2>{department.name}</h2>

              <div className="department-card__leader">
                <span>Руководитель</span>
                <strong>
                  {personName(department.leader?.user ?? null)}
                </strong>
              </div>

              <div className="department-card__footer">
                <div className="department-card__avatars">
                  {department.members.slice(0, 5).map((member) => (
                    <span
                      key={member.userId}
                      title={personName(member.user)}
                    >
                      {initials(member.user)}
                    </span>
                  ))}
                </div>

                <span>Участников: {department.members.length}</span>
              </div>
            </Link>
          ))}

          <Link
            to="/management/departments/new"
            className="department-card department-card--new"
          >
            <ManagementIcon name="plus" size={42} />
            <h2>Новый отдел</h2>
            <p>Добавить подразделение Актива</p>
          </Link>
        </div>
      )}
    </>
  );
}

// Создание и редактирование отдела

function DepartmentEditor({
  department,
  people,
}: {
  department?: Department;
  people: ActivePerson[];
}) {
  const navigate = useNavigate();

  const [name, setName] = useState(department?.name ?? '');

  const [color, setColor] = useState(
    normalizeDepartmentColor(department?.color ?? '--blue-500'),
  );

  const [leaderId, setLeaderId] = useState(
    department?.leaderActivistId ?? '',
  );

  const [memberIds, setMemberIds] = useState<string[]>(
    department?.members.map((member) => member.userId) ?? [],
  );

  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [savedName, setSavedName] = useState(department?.name ?? '');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const busy = saving || deleting;

  const filteredPeople = people.filter((person) =>
    personName(person)
      .toLocaleLowerCase('ru-RU')
      .includes(search.toLocaleLowerCase('ru-RU').trim()),
  );

  const unavailableMembers = department?.members.filter(
    (member) =>
      memberIds.includes(member.userId) &&
      !people.some((person) => person.id === member.userId),
  ) ?? [];

  const leaderUnavailable =
    !!leaderId && !people.some((person) => person.activistId === leaderId);

  const selectLeader = (activistId: string) => {
    setLeaderId(activistId);

    const leader = people.find(
      (person) => person.activistId === activistId,
    );

    if (leader) {
      setMemberIds((current) => [...new Set([...current, leader.id])]);
    }
  };

  const toggleMember = (person: ActivePerson) => {
    if (person.activistId === leaderId || busy) return;

    setMemberIds((current) =>
      current.includes(person.id)
        ? current.filter((value) => value !== person.id)
        : [...current, person.id],
    );
  };

  const getMemberColor = (
    person: ActivePerson,
    selected: boolean,
  ) => {
    if (selected) {
      return color;
    }

    // Если активист не состоит в редактируемом отделе,
    // используем цвет другого его отдела.
    return person.departments?.find(
      (membership) =>
        membership.department.id !== department?.id,
    )?.department.color ?? null;
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();

    if (busy) return;

    setError('');
    setSuccess('');
    setSaving(true);

    try {
      const result = await request<Department>(
        department
          ? `/management/departments/${department.id}`
          : '/management/departments',
        {
          method: department ? 'PATCH' : 'POST',
          body: JSON.stringify({
            name: name.trim(),
            color,
            leaderActivistId: leaderId || null,
            memberIds,
          }),
        },
      );

      setSavedName(result.name);
      setName(result.name);
      setSuccess('Изменения сохранены');

      if (!department) {
        navigate(`/management/departments/${result.id}`, {
          replace: true,
        });
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Не удалось сохранить отдел',
      );
    } finally {
      setSaving(false);
    }
  };

  const deleteDepartment = async () => {
    if (!department || busy) return;

    const confirmed = window.confirm(
      `Удалить отдел «${savedName}»?\n\n` +
      'Все связи активистов с этим отделом, внутренние роли ' +
      'и назначения ролей будут удалены.\n\n' +
      'Сами активисты останутся в системе.\n\n' +
      'Отменить это действие невозможно.',
    );

    if (!confirmed) return;

    setError('');
    setSuccess('');
    setDeleting(true);

    try {
      await request<{ success: boolean }>(
        `/management/departments/${department.id}`,
        { method: 'DELETE' },
      );

      navigate('/management/departments', { replace: true });
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Не удалось удалить отдел',
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <BackLink to="/management/departments" label="Все отделы" />

      <div className="department-hero" style={departmentColorStyle(color)}>
        <div className="department-hero__icon">
          <ManagementIcon name="departments" size={40} />
        </div>

        <div>
          <h1>{name.trim() || 'Новый отдел'}</h1>
          <p>Участников: {memberIds.length}</p>
        </div>
      </div>

      <form className="management__form" onSubmit={save}>
        <section className="management__panel">
          <h2>Информация об отделе</h2>

          <div className="management__fields">
            <label className="management__field">
              Название отдела

              <input
                required
                maxLength={100}
                value={name}
                disabled={busy}
                onChange={(event) => setName(event.target.value)}
                placeholder="Например, Медиа"
              />
            </label>

            <label className="management__field">
              Руководитель

              <select
                value={leaderId}
                disabled={busy}
                onChange={(event) => selectLeader(event.target.value)}
              >
                <option value="">Не назначен</option>

                {leaderUnavailable && (
                  <option value={leaderId} disabled>
                    Текущий руководитель недоступен
                  </option>
                )}

                {people.map((person) => (
                  <option key={person.activistId} value={person.activistId}>
                    {personName(person)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="management__field">
            Эталонный цвет

            <DepartmentColorPicker
              value={color}
              onChange={setColor}
              disabled={busy}
            />
          </div>
        </section>

        <section className="management__panel">
          <div className="management__panel-heading">
            <div>
              <h2>Состав отдела</h2>
              <p>Отметьте активистов, которые входят в этот отдел.</p>
            </div>

            <span className="management__counter">{memberIds.length}</span>
          </div>

          <div className="management__search">
            <ManagementIcon name="search" size={22} />

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Поиск активиста"
              aria-label="Поиск активиста"
            />
          </div>

          <div className="department-member-rows">
            {filteredPeople.map((person) => {
              const isLeader = person.activistId === leaderId;
              const selected = memberIds.includes(person.id);

              return (
                <RowCard
                  key={person.activistId}
                  surname={person.surname}
                  name={person.name}
                  patronymic={person.patronymic}
                  photoUrl={person.photoUrl}
                  color={getMemberColor(person, selected)}
                >
                  <label className="department-member-rows__control">
                    {isLeader && (
                      <span className="department-member-rows__leader">
                        Руководитель
                      </span>
                    )}

                    <input
                      type="checkbox"
                      className="department-member-rows__checkbox"
                      aria-label={`Включить в отдел: ${personName(person)}`}
                      checked={selected}
                      disabled={isLeader || busy}
                      onChange={() => toggleMember(person)}
                    />
                  </label>
                </RowCard>
              );
            })}

            {filteredPeople.length === 0 && (
              <div className="management__empty">
                Активисты не найдены.
              </div>
            )}
          </div>

          {unavailableMembers.length > 0 && (
            <div className="department-unavailable">
              <p>
                Следующие участники больше не являются доступными
                активистами. Исключите их из состава перед сохранением.
              </p>

              {unavailableMembers.map((member) => (
                <div
                  className="department-unavailable__item"
                  key={member.userId}
                >
                  <span>{personName(member.user)}</span>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (department?.leader?.user.id === member.userId) {
                        setLeaderId('');
                      }

                      setMemberIds((current) =>
                        current.filter((id) => id !== member.userId),
                      );
                    }}
                  >
                    Исключить
                  </button>
                </div>
              ))}
            </div>
          )}

          {leaderUnavailable && (
            <p className="management__muted">
              Выберите нового руководителя или оставьте отдел без руководителя.
            </p>
          )}
        </section>

        {error && (
          <div className="management__error" role="alert">
            {error}
          </div>
        )}

        {success && (
          <div className="management__success" role="status">
            {success}
          </div>
        )}

        <div className="management__form-footer">
          <Link
            to="/management/departments"
            className="management__secondary-button"
          >
            Назад
          </Link>

          <button
            className="management__button"
            type="submit"
            disabled={
              busy ||
              leaderUnavailable ||
              unavailableMembers.length > 0
            }
          >
            {saving ? 'Сохранение…' : 'Сохранить отдел'}
          </button>
        </div>

        {department && (
          <section className="department-delete-panel">
            <div className="department-delete-panel__info">
              <h2>Удаление отдела</h2>

              <p>
                Все связи с участниками, внутренние роли и назначения
                ролей будут удалены. Аккаунты активистов сохранятся.
              </p>
            </div>

            <button
              type="button"
              className="department-delete-panel__button"
              disabled={busy}
              onClick={deleteDepartment}
            >
              <ManagementIcon name="trash" size={20} />
              {deleting ? 'Удаление…' : 'Удалить отдел'}
            </button>
          </section>
        )}
      </form>
    </>
  );
}

// Страница нового отдела

function NewDepartmentPage() {
  const people = useRemote<ActivePerson[]>('/management/people');

  if (people.loading || people.error || !people.data) {
    return (
      <LoadingMessage loading={people.loading} error={people.error} />
    );
  }

  return <DepartmentEditor people={people.data} />;
}

// Страница существующего отдела

function DepartmentPage() {
  const { departmentId } = useParams();

  const department = useRemote<Department>(
    `/management/departments/${departmentId}`,
  );

  const people = useRemote<ActivePerson[]>('/management/people');

  if (
    department.loading ||
    people.loading ||
    department.error ||
    people.error ||
    !department.data ||
    !people.data
  ) {
    return (
      <LoadingMessage
        loading={department.loading || people.loading}
        error={department.error || people.error}
      />
    );
  }

  return (
    <DepartmentEditor
      key={department.data.id}
      department={department.data}
      people={people.data}
    />
  );
}

// История действий

function HistoryPage() {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [actorId, setActorId] = useState('');
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);

  const filters = useRemote<HistoryFilters>(
    '/management/history/filters',
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 350);

    return () => window.clearTimeout(timer);
  }, [search]);

  const params = new URLSearchParams({
    q: query,
    departmentId,
    actorId,
    action,
    page: String(page),
  });

  const history = useRemote<HistoryResult>(
    `/management/history?${params.toString()}`,
  );

  const total = history.data?.total ?? 0;
  const pageSize = history.data?.pageSize ?? 30;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  const resetFilters = () => {
    setSearch('');
    setQuery('');
    setDepartmentId('');
    setActorId('');
    setAction('');
    setPage(1);
  };

  return (
    <>
      <BackLink />

      <header className="management__header management__header--row">
        <div>
          <h1>История действий</h1>
          <p>Журнал изменений в системе Актива.</p>
        </div>

        <button
          type="button"
          className="management__secondary-button"
          onClick={() => {
            history.reload();
            filters.reload();
          }}
        >
          <ManagementIcon name="refresh" size={20} />
          Обновить
        </button>
      </header>

      <section className="management__panel">
        <div className="management__search">
          <ManagementIcon name="search" size={24} />

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Поиск по истории действий"
            aria-label="Поиск по истории действий"
          />
        </div>

        <div className="history-filters">
          <label className="management__field">
            Отдел

            <select
              value={departmentId}
              onChange={(event) => {
                setDepartmentId(event.target.value);
                setPage(1);
              }}
            >
              <option value="">Все отделы</option>

              {filters.data?.departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </select>
          </label>

          <label className="management__field">
            Пользователь

            <select
              value={actorId}
              onChange={(event) => {
                setActorId(event.target.value);
                setPage(1);
              }}
            >
              <option value="">Все пользователи</option>
              <option value="system">Система и гости</option>

              {filters.data?.actors.map((actor) => (
                <option key={actor.actorId} value={actor.actorId ?? ''}>
                  {actor.actorName}
                </option>
              ))}
            </select>
          </label>

          <label className="management__field">
            Вид действия

            <select
              value={action}
              onChange={(event) => {
                setAction(event.target.value);
                setPage(1);
              }}
            >
              <option value="">Все действия</option>

              {filters.data?.actions.map((value) => (
                <option key={value} value={value}>
                  {actionLabels[value] ?? value}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="history-filters__footer">
          <span>Найдено записей: {total}</span>

          <button type="button" onClick={resetFilters}>
            Сбросить фильтры
          </button>
        </div>

        {filters.error && (
          <div className="management__error">{filters.error}</div>
        )}
      </section>

      <LoadingMessage error={history.error} loading={history.loading} />

      {!history.loading && !history.error && history.data && (
        <section className="management__panel history-list">
          {history.data.items.length === 0 ? (
            <div className="management__empty">Записей пока нет.</div>
          ) : (
            history.data.items.map((item) => (
              <article className="history-item" key={item.id}>
                <div
                  className={
                    `history-item__icon history-item__icon--` +
                    item.action.toLowerCase()
                  }
                >
                  <ManagementIcon
                    name={
                      item.action === 'UPLOAD'
                        ? 'upload'
                        : item.action === 'CREATE'
                          ? 'plus'
                          : item.action === 'DELETE'
                            ? 'trash'
                            : 'history'
                    }
                    size={24}
                  />
                </div>

                <div className="history-item__body">
                  <div className="history-item__heading">
                    <strong>{item.description}</strong>

                    <span className="history-item__badge">
                      {actionLabels[item.action] ?? item.action}
                    </span>
                  </div>

                  <div className="history-item__meta">
                    <span>{item.actorName}</span>
                    <span>{item.resource}</span>
                  </div>

                  {item.departmentNames.length > 0 && (
                    <div className="history-item__departments">
                      {item.departmentNames.map((name, index) => (
                        <span key={`${name}-${index}`}>{name}</span>
                      ))}
                    </div>
                  )}
                </div>

                <time
                  className="history-item__date"
                  dateTime={item.createdAt}
                >
                  {new Intl.DateTimeFormat('ru-RU', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                    timeZone: 'Europe/Moscow',
                  }).format(new Date(item.createdAt))}
                </time>
              </article>
            ))
          )}

          <div className="history-pagination">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((value) => value - 1)}
            >
              ← Назад
            </button>

            <span>{page} из {pageCount}</span>

            <button
              type="button"
              disabled={page >= pageCount}
              onClick={() => setPage((value) => value + 1)}
            >
              Далее →
            </button>
          </div>
        </section>
      )}
    </>
  );
}

// Права доступа

function PermissionsPage() {
  return (
    <>
      <BackLink />

      <header className="management__header">
        <h1>Права доступа</h1>
        <p>Управление ролями и привилегиями пользователей.</p>
      </header>

      <section className="management__panel permissions-placeholder">
        <div className="management__tile-icon">
          <ManagementIcon name="shield" size={48} />
        </div>

        <h2>Раздел в разработке</h2>
      </section>
    </>
  );
}

// Маршрутизация

export function ManagementPage() {
  return (
    <main className="management">
      <Routes>
        <Route index element={<ManagementHome />} />
        <Route path="departments" element={<DepartmentsPage />} />
        <Route path="departments/new" element={<NewDepartmentPage />} />
        <Route path="departments/:departmentId" element={<DepartmentPage />} />
        <Route path="applications" element={<ApplicationsPage />} />
        <Route path="events" element={<EventManagementPage />} />
        <Route path="events/:eventId" element={<EventWorkspacePage managementMode />} />
        <Route path="history" element={<HistoryPage />} />
        <Route path="permissions" element={<PermissionsPage />} />
      </Routes>
    </main>
  );
}