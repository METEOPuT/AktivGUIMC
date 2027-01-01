import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { DeleteButton } from '../components/DeleteButton';
import { EditButton } from '../components/EditButton';
import { fetchActivists } from '../features/activists/api';
import type { Activist } from '../features/activists/types';
import {
  deleteEvent, fetchEvent, fetchManagedEventTypes, removeEventParticipant,
  saveEventParticipant, updateEventCoefficients, updateEventPoints,
} from '../features/events/api';
import { ContributionPicker, OrganizerRow, OrganizerSearchList } from '../features/events/OrganizerControls';
import { eventPersonName } from '../features/events/organizer-utils';
import type { Event, EventContribution, EventParticipant, EventType } from '../features/events/types';
import './EventSettingsPage.css';

type CoefficientKey = 'orgPercent' | 'activeOrgPercent' | 'authorPercent';

const coefficientFields: { key: CoefficientKey; label: string }[] = [
  { key: 'orgPercent', label: 'Организатор' },
  { key: 'activeOrgPercent', label: 'Активный организатор' },
  { key: 'authorPercent', label: 'Автор' },
];

const statuses: Record<Event['status'], string> = {
  PREPARATION: 'Подготовка',
  IN_PROGRESS: 'В процессе',
  COMPLETED: 'Завершено',
  CANCELLED: 'Отменено',
};

function formatDate(value: string) {
  return new Date(value).toLocaleString('ru-RU', {
    day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function contributionFor(member: EventParticipant): EventContribution {
  return member.isAuthor ? 'AUTHOR' : member.isDistinguished ? 'DISTINGUISHED' : 'PARTICIPANT';
}

function signedPoints(points: number) {
  return points > 0 ? `+${points}` : String(points);
}

interface InlineNumberProps {
  value: number;
  label: string;
  min: number;
  max: number;
  suffix?: string;
  disabled?: boolean;
  onSave: (value: number) => void;
}

function InlineNumber({
  value, label, min, max, suffix, disabled = false, onSave,
}: InlineNumberProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const active = useRef(false);

  function start() {
    if (disabled) return;
    setError('');
    setDraft(String(value));
    active.current = true;
    setEditing(true);
  }

  function cancel() {
    active.current = false;
    setEditing(false);
    setError('');
  }

  function commit() {
    if (!active.current) return;
    active.current = false;
    setEditing(false);
    if (disabled) return;

    const next = Number(draft);
    if (!draft.trim() || !Number.isInteger(next) || next < min || next > max) {
      setError(`Введите целое число от ${min} до ${max}.`);
      return;
    }
    setError('');
    if (next !== value) onSave(next);
  }

  return (
    <div className="event-settings__number">
      <div className="event-settings__number-controls">
        {editing ? (
          <input type="number" autoFocus value={draft} min={min} max={max} step={1}
            aria-label={label}
            onChange={event => setDraft(event.target.value)}
            onFocus={event => event.currentTarget.select()}
            onBlur={commit}
            onKeyDown={event => {
              if (event.key === 'Enter') { event.preventDefault(); commit(); }
              if (event.key === 'Escape') { event.preventDefault(); cancel(); }
            }} />
        ) : (
          <>
            <button type="button" className="event-settings__number-value" disabled={disabled}
              aria-label={`${label}: ${value}. Изменить`} onClick={start}>
              {value}{suffix}
            </button>
            <EditButton className="event-settings__edit" disabled={disabled} onClick={start}
              aria-label={`Изменить: ${label}`} />
          </>
        )}
      </div>
      {error && <span className="event-settings__number-error" role="alert">{error}</span>}
    </div>
  );
}

export function EventSettingsPage() {
  const { eventId = '' } = useParams();
  const navigate = useNavigate();
  const [event, setEvent] = useState<Event | null>(null);
  const [eventTypes, setEventTypes] = useState<EventType[]>([]);
  const [activists, setActivists] = useState<Activist[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const activeId = useRef(eventId);

  const load = useCallback(async () => {
    const [record, people, types] = await Promise.all([
      fetchEvent(eventId), fetchActivists(), fetchManagedEventTypes(),
    ]);
    if (activeId.current !== eventId) return;
    setEvent(record);
    setActivists(people);
    setEventTypes(types);
  }, [eventId]);

  useEffect(() => {
    let active = true;
    activeId.current = eventId;
    setLoading(true);
    setLoadError('');
    setError('');
    setStatus('');
    setDeleteError('');
    setEvent(null);
    load().catch((cause: Error) => { if (active) setLoadError(cause.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [load]);

  const assignedIds = useMemo(() => new Set((event?.participants ?? []).map(member => member.activistId)), [event?.participants]);
  const availableActivists = useMemo(() => activists.filter(person => !assignedIds.has(person.id)), [activists, assignedIds]);
  const activistsById = useMemo(() => new Map(activists.map(person => [person.id, person])), [activists]);

  const allowed = event?.permissions?.canManage === true;
  const locked = event?.status === 'CANCELLED';
  const disabled = saving || !allowed || locked;

  async function mutate(action: () => Promise<unknown>, message: string) {
    if (busy.current || !allowed || locked) return;
    busy.current = true;
    setSaving(true);
    setError('');
    setStatus('');
    try {
      await action();
      await load();
      setStatus(message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось сохранить изменения');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  function addOrganizer(ids: string[]) {
    const activistId = ids[0];
    if (!activistId || assignedIds.has(activistId)) return;
    // Работа с ролями остаётся в рабочем столе. Новому участнику
    // backend сам задаёт стандартную рабочую роль.
    void mutate(() => saveEventParticipant(eventId, {
      activistId, contribution: 'PARTICIPANT',
    }), 'Организатор добавлен');
  }

  function changeContribution(member: EventParticipant, contribution: EventContribution) {
    if (contributionFor(member) === contribution) return;
    // eventRole намеренно не передаётся: текущая роль сохраняется сервером.
    void mutate(() => saveEventParticipant(eventId, {
      activistId: member.activistId, contribution,
    }), 'Вес организатора изменён');
  }

  function removeOrganizer(member: EventParticipant) {
    if (disabled || busy.current) return;
    if (!window.confirm(`Убрать ${eventPersonName(member.activist.user)} из мероприятия? Его начисления будут аннулированы.`)) return;
    void mutate(() => removeEventParticipant(eventId, member.activistId), 'Организатор удалён');
  }

  async function removeCurrentEvent() {
    if (!event || !allowed || busy.current) return;
    if (!window.confirm(`Удалить мероприятие «${event.title}» навсегда? Все задачи, состав и начисления, включая штрафы, будут удалены. Восстановить мероприятие нельзя.`)) return;
    busy.current = true;
    setSaving(true);
    setDeleteError('');
    try {
      await deleteEvent(eventId);
      navigate('/management/events', { replace: true });
    } catch (cause) {
      setDeleteError(cause instanceof Error ? cause.message : 'Не удалось удалить мероприятие');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  if (loading) return <p className="management__empty">Открываем настройки мероприятия…</p>;

  if (!event || !allowed || loadError) {
    return (
      <section className="event-settings">
        <Link to="/management/events" className="management__back">← Все мероприятия</Link>
        <p className="management__error" role="alert">{loadError || 'Мероприятие недоступно.'}</p>
      </section>
    );
  }

  const type = eventTypes.find(item => item.id === event.type.id);
  const members = [...(event.participants ?? [])].sort((a, b) =>
    Number(b.isAuthor) - Number(a.isAuthor) ||
    eventPersonName(a.activist.user).localeCompare(eventPersonName(b.activist.user), 'ru'),
  );

  return (
    <section className="event-settings">
      <Link to="/management/events" className="management__back">← Все мероприятия</Link>

      <header className="event-settings__hero">
        <div className="event-settings__summary">
          <div className="event-settings__tags">
            <span>{event.type.name}</span>
            <span>{statuses[event.status]}</span>
          </div>
          <h1>{event.title}</h1>
          {event.description && <p className="event-settings__description">{event.description}</p>}
          <dl className="event-settings__meta">
            <div><dt>Место проведения</dt><dd>{event.location || 'Не указано'}</dd></div>
            <div><dt>Начало</dt><dd><time dateTime={event.startsAt}>{formatDate(event.startsAt)}</time></dd></div>
            <div><dt>Окончание</dt><dd><time dateTime={event.endsAt}>{formatDate(event.endsAt)}</time></dd></div>
          </dl>
        </div>

        <div className="event-settings__price">
          <div className="event-settings__price-heading">
            <h2>Стоимость мероприятия</h2>
          </div>
          <InlineNumber label="Стоимость мероприятия" value={event.points}
            min={-100000} max={100000} disabled={disabled}
            onSave={value => void mutate(() => updateEventPoints(eventId, value), 'Стоимость обновлена')} />
          <p>Баллов по умолчанию: <strong>{type?.defaultPoints ?? '—'}</strong></p>
          <p className="event-settings__hint">Нажмите на число. Enter или клик вне поля сохраняет изменение.</p>
        </div>
      </header>

      {locked && <p className="management__error">Мероприятие отменено. Изменение стоимости, коэффициентов и состава недоступно.</p>}
      <div className="event-settings__feedback" aria-live="polite">
        {saving ? <span>Сохраняем изменения…</span> : status && <span className="event-settings__success">{status}</span>}
        {error && <p className="management__error" role="alert">{error}</p>}
      </div>

      <section className="event-settings__panel">
        <h2>Коэффициенты начисления</h2>
        <div className="event-settings__coefficients">
          {coefficientFields.map(({ key, label }) => (
            <div className="event-settings__coefficient" key={key}>
              <h3>{label}</h3>
              <InlineNumber label={label} value={event[key]} suffix="%" min={0} max={1000}
                disabled={disabled}
                onSave={value => void mutate(() => updateEventCoefficients(eventId, { [key]: value }), 'Коэффициент обновлён')} />
              <span>По умолчанию: {type ? `${type[key]}%` : '—'}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="event-settings__panel">
        <div className="event-settings__heading">
          <h2>Добавить организаторов</h2>
          <p>Нажмите на активиста, чтобы включить его в состав.</p>
        </div>
        <OrganizerSearchList people={availableActivists} disabled={disabled} compact onAdd={addOrganizer} />
      </section>

      <section className="event-settings__panel">
        <div className="event-settings__heading">
          <h2>Вес организаторов <span className="event-settings__count">{members.length}</span></h2>
        </div>
        {members.length ? (
          <div className="event-settings__members">
            {members.map(member => {
              const name = eventPersonName(member.activist.user);
              const points = member.awardedPoints ?? 0;
              return (
                <div className="event-settings__member" key={member.activistId}>
                  <OrganizerRow person={member.activist.user} photoUrl={member.activist.photoUrl}
                    color={activistsById.get(member.activistId)?.user.departments?.[0]?.department.color}>
                    <ContributionPicker value={contributionFor(member)} canChooseAuthor
                      disabled={disabled} onChange={value => changeContribution(member, value)} />
                    <strong className={`event-settings__points${points < 0 ? ' is-negative' : ''}`}
                      aria-label={`${name}: ${points} баллов`}>{signedPoints(points)}</strong>
                    <DeleteButton className="event-settings__remove" disabled={disabled}
                      aria-label={`Убрать ${name} из мероприятия`} onClick={() => removeOrganizer(member)} />
                  </OrganizerRow>
                </div>
              );
            })}
          </div>
        ) : <p className="management__empty">В составе пока нет организаторов.</p>}
      </section>

      <section className="event-settings__danger" aria-labelledby="event-danger-title">
        <h2 id="event-danger-title">Опасная зона</h2>
        <div className="event-settings__danger-row">
          <div>
            <h3>Удаление мероприятия</h3>
            <p>Мероприятие, его план и состав будут удалены навсегда. Все начисленные за него баллы и штрафы будут аннулированы. Восстановление невозможно.</p>
          </div>
          <button type="button" className="event-settings__danger-button" disabled={saving}
            onClick={() => void removeCurrentEvent()}>Удалить мероприятие навсегда</button>
        </div>
        {deleteError && <p className="management__error" role="alert">{deleteError}</p>}
      </section>
    </section>
  );
}
