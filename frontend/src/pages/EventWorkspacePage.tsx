import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ContributionPicker, OrganizerRow, OrganizerSearchList } from '../features/events/OrganizerControls';
import { contributionLabels, DEFAULT_EVENT_ROLE, eventPersonName } from '../features/events/organizer-utils';
import { fetchActivists } from '../features/activists/api';
import type { Activist } from '../features/activists/types';
import {
  dateAndOptionalTimeToIso,
  formatEventDateTime,
} from '../features/events/date-utils';
import {
  addEventTask,
  deleteEventTask,
  deleteEvent,
  fetchEvent,
  updateEventPoints,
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
import '../features/events/EventCard.css';
import './EventWorkspacePage.css';

const nextTaskStatus: Record<EventTaskStatus, EventTaskStatus> = {
  TODO: 'DONE',
  DONE: 'NOT_DONE',
  NOT_DONE: 'TODO',
};

function contributionFor(participant: EventParticipant): EventContribution {
  if (participant.isAuthor) return 'AUTHOR';
  if (participant.isDistinguished) return 'DISTINGUISHED';
  return 'PARTICIPANT';
}

export function EventWorkspacePage({ managementMode = false }: { managementMode?: boolean }) {
  const { eventId = '' } = useParams();
  const navigate = useNavigate();
  const [isDeleting, setIsDeleting] = useState(false);
  const [roleEdit, setRoleEdit] = useState<{ activistId: string; value: string } | null>(null);
  const [pointsDraft, setPointsDraft] = useState('');
  const [event, setEvent] = useState<Event | null>(null);
  const [activists, setActivists] = useState<Activist[]>([]);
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
    setPointsDraft(String(eventRecord.points));
    setActivists(eventActivists);
  }, [eventId]);

  useEffect(() => {
    setIsLoading(true);
    setRoleEdit(null);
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

  const availableActivists = useMemo(
    () => activists.filter(activist => !assignedIds.has(activist.id)),
    [activists, assignedIds],
  );
  const activistsById = useMemo(() => new Map(activists.map(activist => [activist.id, activist])), [activists]);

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

  const canManage = event?.permissions?.canManage === true;
  const canEditTasks = event?.permissions?.canEditTasks === true;
  const ratingLocked = event?.status === 'CANCELLED';
  const canEditTeam = event?.permissions?.canEditTeam === true && !ratingLocked;
  const canEditParticipant = (participant: EventParticipant) =>
    canEditTeam && (canManage || !participant.isAuthor);

  async function removeCurrentEvent() {
    if (!event || !managementMode || !canManage || isSaving || isDeleting) return;
    if (!window.confirm(
      `Удалить мероприятие «${event.title}» навсегда? Все его задачи, состав и начисления (включая штрафы) будут удалены. Восстановить мероприятие нельзя.`,
    )) return;

    setError('');
    setIsDeleting(true);
    setIsSaving(true);
    try {
      await deleteEvent(eventId);
      navigate('/management/events', { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось удалить мероприятие');
    } finally {
      setIsDeleting(false);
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

  async function changeContribution(participant: EventParticipant, contribution: EventContribution) {
    if (isSaving || !canEditParticipant(participant) || contribution === contributionFor(participant)) return;
    await runAction(() => saveEventParticipant(eventId, {
      activistId: participant.activistId,
      contribution,
      eventRole: participant.eventRole ?? undefined,
    }));
  }

  async function saveRole(participant: EventParticipant) {
    if (isSaving || !canEditParticipant(participant) || roleEdit?.activistId !== participant.activistId) return;
    const value = roleEdit.value.trim() || DEFAULT_EVENT_ROLE;
    const saved = await runAction(() => saveEventParticipant(eventId, {
      activistId: participant.activistId,
      contribution: contributionFor(participant),
      eventRole: value,
    }));
    if (saved) setRoleEdit(null);
  }

  async function addParticipant(ids: string[]) {
    const activistId = ids[0];
    if (!activistId || assignedIds.has(activistId) || !canEditTeam || isSaving) return;
    await runAction(() => saveEventParticipant(eventId, {
      activistId,
      contribution: 'PARTICIPANT',
    }));
  }

  async function removeParticipant(participant: EventParticipant) {
    if (isSaving || !canEditParticipant(participant)) return;
    if (!window.confirm(`Убрать ${eventPersonName(participant.activist.user)} из мероприятия? Начисленные за него баллы аннулируются.`)) return;
    const removed = await runAction(() => removeEventParticipant(eventId, participant.activistId));
    if (removed && roleEdit?.activistId === participant.activistId) setRoleEdit(null);
  }

  if (isLoading) {
    return (
      <p className="applications-page__status">
        Открываем рабочий стол…
      </p>
    );
  }

  if (!event || (managementMode && !canManage)) {
    return (
      <section className={managementMode ? "event-workspace event-workspace--management" : "event-workspace"}>
        <p className="form-error">
          {error || (managementMode ? 'Нет доступа к управлению мероприятием.' : 'Мероприятие не найдено.')}
        </p>
        <Link to={managementMode ? "/management/events?tab=events" : "/events"}>Вернуться к мероприятиям</Link>
      </section>
    );
  }

  return (
    <section className={managementMode ? "event-workspace event-workspace--management" : "event-workspace"}>
      <Link className="event-workspace__back" to={managementMode ? "/management/events?tab=events" : "/events"}>
        ← Все мероприятия
      </Link>

      <header className="event-workspace__hero">
        <div>
          <span className="event-workspace__eyebrow">
            РАБОЧИЙ СТОЛ МЕРОПРИЯТИЯ
          </span>
          <h1>{event.title}</h1>
          <p>
            {event.type.name} · {new Date(event.startsAt).toLocaleString('ru-RU')} —{' '}
            {new Date(event.endsAt).toLocaleString('ru-RU')}
          </p>
          {event.location && <p>{event.location}</p>}
        </div>
        <div className="event-workspace__hero-actions">
          <span className="event-workspace__points">{event.points} баллов</span>
          {managementMode && canManage && (
            <button type="button" className="event-delete-button" disabled={isSaving}
              onClick={() => void removeCurrentEvent()}>
              {isDeleting ? 'Удаление…' : 'Удалить навсегда'}
            </button>
          )}
        </div>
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

      {canManage && managementMode && (
        <section className="event-workspace__panel event-rating-panel">
          <h2>Баллы и рейтинг</h2>
          <p>Коэффициенты сохранены при создании мероприятия: Организатор — {event.orgPercent}%, Активный организатор — {event.activeOrgPercent}%, Автор — {event.authorPercent}%.</p>
          <form className="event-rating-panel__form" onSubmit={(e) => {
            e.preventDefault();
            if (ratingLocked || isSaving) return;
            const value = Number(pointsDraft);
            if (!pointsDraft.trim() || !Number.isInteger(value) || value < -100000 || value > 100000) return;
            void runAction(() => updateEventPoints(eventId, value));
          }}>
            <label>
              Базовая стоимость
              <input type="number" min={-100000} max={100000} step={1} required value={pointsDraft}
                onChange={e => setPointsDraft(e.target.value)} disabled={ratingLocked || isSaving} />
            </label>
            <button type="submit" className="management__button" disabled={ratingLocked || isSaving || pointsDraft === String(event.points)}>Сохранить баллы</button>
          </form>
          <p>Баллы начисляются автоматически при добавлении организатора и пересчитываются при изменении стоимости или метки.</p>
          {ratingLocked && <p>Мероприятие отменено. Изменение рейтинга недоступно.</p>}
        </section>
      )}

      {canEditTeam && (
        <section className="event-workspace__panel">
          <div className="event-workspace__panel-heading">
            <h2>Добавить организаторов</h2>
          </div>
          <OrganizerSearchList people={availableActivists} disabled={isSaving}
            onAdd={ids => void addParticipant(ids)} />
        </section>
      )}

      <section className="event-workspace__panel">
        <div className="event-workspace__panel-heading">
          <div>
            <h2>Управление организаторами <span className="event-workspace__count">{event._count.participants}</span></h2>
            <p className="event-workspace__hint">Нажмите на рабочую роль, чтобы изменить её. Метка определяет начисление баллов.</p>
          </div>
        </div>

        {(event.participants ?? []).length === 0 ? (
          <p className="event-workspace__empty">В команду пока никто не добавлен.</p>
        ) : (
          <div className="event-workspace__members">
            {(event.participants ?? []).map(participant => {
              const person = participant.activist.user;
              const role = participant.eventRole?.trim() || DEFAULT_EVENT_ROLE;
              const contribution = contributionFor(participant);
              const editable = canEditParticipant(participant);
              const editing = roleEdit?.activistId === participant.activistId;
              const points = participant.awardedPoints ?? 0;

              return (
                <article className="event-workspace__member" key={participant.activistId}>
                  <OrganizerRow person={person} photoUrl={participant.activist.photoUrl}
                    color={activistsById.get(participant.activistId)?.user.departments?.[0]?.department.color}>
                    {editable ? (
                      <button type="button" className="event-workspace__role"
                        title={role} aria-label={`Рабочая роль ${eventPersonName(person)}: ${role}. Изменить`}
                        aria-expanded={editing}
                        disabled={isSaving || (roleEdit !== null && !editing)}
                        onClick={() => {
                          if (!editing) setRoleEdit({ activistId: participant.activistId, value: role });
                        }}>
                        <span>{role}</span>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                          strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="m13.5 6.5 4 4M4 20l4.5-1 12-12a2.8 2.8 0 0 0-4-4l-12 12L4 20Z" />
                        </svg>
                      </button>
                    ) : <span className="event-workspace__role" title={role}><span>{role}</span></span>}
                  </OrganizerRow>

                  {editing && roleEdit && (
                    <form className="event-workspace__role-editor"
                      onSubmit={event => { event.preventDefault(); void saveRole(participant); }}>
                      <input autoFocus value={roleEdit.value} maxLength={100} disabled={isSaving}
                        aria-label={`Рабочая роль ${eventPersonName(person)}`} placeholder={DEFAULT_EVENT_ROLE}
                        onChange={event => setRoleEdit({ activistId: participant.activistId, value: event.target.value })}
                        onKeyDown={event => {
                          if (event.key === 'Escape' && !isSaving) { event.preventDefault(); setRoleEdit(null); }
                        }} />
                      <div className="event-workspace__role-actions">
                        <button type="submit" className="event-workspace__save-member" disabled={isSaving}>Сохранить</button>
                        <button type="button" className="event-workspace__cancel-role" disabled={isSaving}
                          onClick={() => setRoleEdit(null)}>Отмена</button>
                      </div>
                    </form>
                  )}

                  <div className="event-workspace__member-info">
                    <ContributionPicker value={contribution} canChooseAuthor={canManage}
                      editable={editable} disabled={isSaving}
                      label={`Метка ${eventPersonName(person)}: ${contributionLabels[contribution]}. Изменить`}
                      onChange={value => void changeContribution(participant, value)} />
                    <strong className={`event-workspace__member-points${points < 0 ? ' is-negative' : ''}`}>
                      {points > 0 ? '+' : ''}{points} б.
                    </strong>
                  </div>
                  <div className="event-workspace__member-footer">
                    {person.tg && <span className="event-workspace__member-contact">{person.tg}</span>}
                    {editable && <button type="button" className="event-workspace__remove-member"
                      disabled={isSaving} onClick={() => void removeParticipant(participant)}
                      aria-label={`Убрать ${eventPersonName(person)} из мероприятия`}>
                      Убрать
                    </button>}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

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
                    disabled={isSaving || !canEditTasks}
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
                    disabled={isSaving || !canEditTasks}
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
              isSaving || !canEditTasks ||
              !newTaskTitle.trim() ||
              !newTaskDate
            }
          >
            Добавить пункт
          </button>
        </div>
      </section>

    </section>
  );
}