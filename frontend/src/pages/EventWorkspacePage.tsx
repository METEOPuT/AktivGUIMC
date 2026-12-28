import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchActivists } from '../features/activists/api';
import type { Activist } from '../features/activists/types';
import {
  dateAndOptionalTimeToIso,
  formatEventDateTime,
} from '../features/events/date-utils';
import {
  addEventTask,
  deleteEventTask,
  fetchEvent,
  removeEventParticipant,
  saveEventParticipant,
  updateEventTask,
} from '../features/events/api';
import type {
  Event,
  EventContribution,
  EventParticipant,
  EventTask,
  EventTaskStatus,
} from '../features/events/types';
import './EventWorkspacePage.css';

const contributionLabels: Record<EventContribution, string> = {
  PARTICIPANT: 'Участник',
  AUTHOR: 'Автор',
  DISTINGUISHED: 'Хорошо работал',
};

const nextTaskStatus: Record<EventTaskStatus, EventTaskStatus> = {
  TODO: 'DONE',
  DONE: 'NOT_DONE',
  NOT_DONE: 'TODO',
};

function personName(person: {
  surname: string;
  name: string;
  patronymic: string | null;
}) {
  return [person.surname, person.name, person.patronymic]
    .filter(Boolean)
    .join(' ');
}

function contributionFor(participant: EventParticipant): EventContribution {
  if (participant.isAuthor) return 'AUTHOR';
  if (participant.isDistinguished) return 'DISTINGUISHED';
  return 'PARTICIPANT';
}

export function EventWorkspacePage() {
  const { eventId = '' } = useParams();
  const [event, setEvent] = useState<Event | null>(null);
  const [activists, setActivists] = useState<Activist[]>([]);
  const [selectedActivistId, setSelectedActivistId] = useState('');
  const [newContribution, setNewContribution] =
    useState<EventContribution>('PARTICIPANT');
  const [newRole, setNewRole] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDate, setNewTaskDate] = useState('');
  const [newTaskTime, setNewTaskTime] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const loadWorkspace = useCallback(async () => {
    const [eventRecord, eventActivists] = await Promise.all([
      fetchEvent(eventId),
      fetchActivists(),
    ]);

    setEvent(eventRecord);
    setActivists(eventActivists);
  }, [eventId]);

  useEffect(() => {
    setIsLoading(true);
    loadWorkspace()
      .catch((cause: Error) => setError(cause.message))
      .finally(() => setIsLoading(false));
  }, [loadWorkspace]);

  const assignedIds = useMemo(
    () =>
      new Set(
        (event?.participants ?? []).map(
          (participant) => participant.activistId,
        ),
      ),
    [event?.participants],
  );

  const availableActivists = activists.filter(
    (activist) => !assignedIds.has(activist.id),
  );

  async function runAction(action: () => Promise<unknown>): Promise<boolean> {
    setError('');
    setIsSaving(true);

    try {
      await action();
      await loadWorkspace();
      return true;
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Не удалось сохранить изменения',
      );
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  function isOverdue(task: EventTask) {
    return (
      task.status === 'TODO' &&
      task.dueAt !== null &&
      new Date(task.dueAt).getTime() < Date.now()
    );
  }

  async function addTask() {
    if (!newTaskTitle.trim() || !newTaskDate) return;

    const dueAt = dateAndOptionalTimeToIso(
      newTaskDate,
      newTaskTime,
      '23:59',
    );

    const saved = await runAction(() =>
      addEventTask(eventId, newTaskTitle.trim(), dueAt),
    );

    if (saved) {
      setNewTaskTitle('');
      setNewTaskDate('');
      setNewTaskTime('');
    }
  }

  function updateParticipantDraft(
    activistId: string,
    patch: Partial<
      Pick<
        EventParticipant,
        'isAuthor' | 'isDistinguished' | 'eventRole'
      >
    >,
  ) {
    setEvent((current) => {
      if (!current) return current;

      return {
        ...current,
        participants: (current.participants ?? []).map((participant) =>
          participant.activistId === activistId
            ? { ...participant, ...patch }
            : participant,
        ),
      };
    });
  }

  async function saveParticipant(participant: EventParticipant) {
    await runAction(() =>
      saveEventParticipant(eventId, {
        activistId: participant.activistId,
        contribution: contributionFor(participant),
        eventRole: participant.eventRole ?? undefined,
      }),
    );
  }

  async function addParticipant() {
    if (!selectedActivistId) return;

    const saved = await runAction(() =>
      saveEventParticipant(eventId, {
        activistId: selectedActivistId,
        contribution: newContribution,
        eventRole: newRole.trim() || undefined,
      }),
    );

    if (saved) {
      setSelectedActivistId('');
      setNewContribution('PARTICIPANT');
      setNewRole('');
    }
  }

  if (isLoading) {
    return (
      <p className="applications-page__status">
        Открываем рабочий стол…
      </p>
    );
  }

  if (!event) {
    return (
      <main className="event-workspace">
        <p className="form-error">
          {error || 'Мероприятие не найдено.'}
        </p>
        <Link to="/events">Вернуться к мероприятиям</Link>
      </main>
    );
  }

  return (
    <main className="event-workspace">
      <Link className="event-workspace__back" to="/events">
        ← Все мероприятия
      </Link>

      <header className="event-workspace__hero">
        <div>
          <span className="event-workspace__eyebrow">
            РАБОЧИЙ СТОЛ МЕРОПРИЯТИЯ
          </span>
          <h1>{event.title}</h1>
          <p>
            {event.type.name} · {formatEventDateTime(event.startsAt)} —{' '}
            {formatEventDateTime(event.endsAt)}
          </p>
          {event.location && <p>{event.location}</p>}
        </div>
        <span className="event-workspace__points">
          {event.points} баллов
        </span>
      </header>

      {event.description && (
        <p className="event-workspace__description">
          {event.description}
        </p>
      )}

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <section className="event-workspace__panel">
        <div className="event-workspace__panel-heading">
          <div>
            <span className="event-workspace__eyebrow">
              ПОДГОТОВКА И ПРОВЕДЕНИЕ
            </span>
            <h2>План мероприятия</h2>
          </div>
          <div
            className="event-workspace__legend"
            aria-label="Обозначения статуса"
          >
            <span><b className="is-done">✓</b> Выполнено</span>
            <span><b className="is-overdue">!</b> Срок прошёл</span>
            <span><b className="is-not-done">×</b> Не выполнено</span>
          </div>
        </div>

        {(event.tasks ?? []).length === 0 ? (
          <p className="event-workspace__empty">
            Пока нет пунктов плана. Добавьте первый ниже.
          </p>
        ) : (
          <div className="event-workspace__checklist">
            {(event.tasks ?? []).map((task, index) => {
              const overdue = isOverdue(task);
              const icon =
                task.status === 'DONE'
                  ? '✓'
                  : task.status === 'NOT_DONE'
                    ? '×'
                    : overdue
                      ? '!'
                      : '□';

              const statusLabel =
                task.status === 'DONE'
                  ? 'Выполнено'
                  : task.status === 'NOT_DONE'
                    ? 'Не выполнено'
                    : overdue
                      ? 'Срок прошёл, статус не отмечен'
                      : 'Не отмечено';

              return (
                <div
                  className={`event-workspace__task ${
                    task.status === 'DONE' ? 'is-completed' : ''
                  }`}
                  key={task.id}
                >
                  <span className="event-workspace__task-index">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="event-workspace__task-title">
                    {task.title}
                  </span>
                  <span className="event-workspace__task-date">
                    {task.dueAt
                      ? formatEventDateTime(task.dueAt)
                      : 'Без срока'}
                  </span>
                  <button
                    type="button"
                    className={`event-workspace__status ${
                      task.status === 'DONE'
                        ? 'is-done'
                        : task.status === 'NOT_DONE'
                          ? 'is-not-done'
                          : overdue
                            ? 'is-overdue'
                            : ''
                    }`}
                    title={`${statusLabel}. Нажмите, чтобы сменить статус.`}
                    aria-label={`${task.title}: ${statusLabel}. Нажмите, чтобы сменить статус.`}
                    disabled={isSaving}
                    onClick={() =>
                      runAction(() =>
                        updateEventTask(
                          eventId,
                          task.id,
                          nextTaskStatus[task.status],
                        ),
                      )
                    }
                  >
                    {icon}
                  </button>
                  <button
                    type="button"
                    className="event-workspace__remove"
                    aria-label={`Удалить пункт «${task.title}»`}
                    disabled={isSaving}
                    onClick={() =>
                      runAction(() => deleteEventTask(eventId, task.id))
                    }
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <div className="event-workspace__add-task">
          <input
            aria-label="Новый пункт плана"
            value={newTaskTitle}
            onChange={(inputEvent) =>
              setNewTaskTitle(inputEvent.target.value)
            }
            maxLength={180}
            placeholder="Например: Последнее собрание"
          />
          <input
            aria-label="Дата пункта плана"
            type="date"
            required
            value={newTaskDate}
            onChange={(inputEvent) =>
              setNewTaskDate(inputEvent.target.value)
            }
          />
          <input
            aria-label="Время пункта плана, необязательно"
            type="time"
            value={newTaskTime}
            onChange={(inputEvent) =>
              setNewTaskTime(inputEvent.target.value)
            }
          />
          <button
            type="button"
            className="apply-submit"
            onClick={addTask}
            disabled={
              isSaving ||
              !newTaskTitle.trim() ||
              !newTaskDate
            }
          >
            Добавить пункт
          </button>
        </div>
      </section>

      <section className="event-workspace__panel">
        <div className="event-workspace__panel-heading">
          <div>
            <span className="event-workspace__eyebrow">СОСТАВ</span>
            <h2>
              Активисты{' '}
              <span className="event-workspace__count">
                {event._count.participants}
              </span>
            </h2>
          </div>
        </div>

        <div className="event-workspace__add-member">
          <label>
            Активист
            <select
              value={selectedActivistId}
              onChange={(inputEvent) =>
                setSelectedActivistId(inputEvent.target.value)
              }
            >
              <option value="">Выберите активиста</option>
              {availableActivists.map((activist) => (
                <option key={activist.id} value={activist.id}>
                  {personName(activist.user)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Участие
            <select
              value={newContribution}
              onChange={(inputEvent) =>
                setNewContribution(
                  inputEvent.target.value as EventContribution,
                )
              }
            >
              {Object.entries(contributionLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label>
            Роль в мероприятии
            <input
              value={newRole}
              onChange={(inputEvent) => setNewRole(inputEvent.target.value)}
              maxLength={100}
              placeholder="Например: видеограф"
            />
          </label>
          <button
            type="button"
            className="apply-submit"
            onClick={addParticipant}
            disabled={isSaving || !selectedActivistId}
          >
            Добавить активиста
          </button>
        </div>

        {(event.participants ?? []).length === 0 ? (
          <p className="event-workspace__empty">
            В команду пока никто не добавлен.
          </p>
        ) : (
          <div className="event-workspace__members">
            {(event.participants ?? []).map((participant) => (
              <div
                className="event-workspace__member"
                key={participant.activistId}
              >
                <div className="event-workspace__member-person">
                  <strong>{personName(participant.activist.user)}</strong>
                  <span>{participant.activist.user.tg}</span>
                </div>
                <label>
                  Вклад
                  <select
                    value={contributionFor(participant)}
                    onChange={(inputEvent) => {
                      const contribution =
                        inputEvent.target.value as EventContribution;

                      updateParticipantDraft(participant.activistId, {
                        isAuthor: contribution === 'AUTHOR',
                        isDistinguished: contribution === 'DISTINGUISHED',
                      });
                    }}
                  >
                    {Object.entries(contributionLabels).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Роль в мероприятии
                  <input
                    value={participant.eventRole ?? ''}
                    onChange={(inputEvent) =>
                      updateParticipantDraft(participant.activistId, {
                        eventRole: inputEvent.target.value,
                      })
                    }
                    maxLength={100}
                    placeholder="Например: точка 1"
                  />
                </label>
                <button
                  type="button"
                  className="event-workspace__save-member"
                  disabled={isSaving}
                  onClick={() => saveParticipant(participant)}
                >
                  Сохранить
                </button>
                <button
                  type="button"
                  className="event-workspace__remove"
                  aria-label={`Убрать ${personName(participant.activist.user)} из мероприятия`}
                  disabled={isSaving}
                  onClick={() =>
                    runAction(() =>
                      removeEventParticipant(
                        eventId,
                        participant.activistId,
                      ),
                    )
                  }
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}