import { useEffect, useMemo, useState, type DragEvent, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { DeleteButton } from '../../components/DeleteButton';
import { ContributionPicker, OrganizerRow, OrganizerSearchList } from './OrganizerControls';
import { contributionLabels, eventPersonName } from './organizer-utils';
import { fetchActivists } from '../activists/api';
import type { Activist } from '../activists/types';
import { dateAndOptionalTimeToIso } from './date-utils';
import { createEvent, fetchEventAccess, fetchEventTypes } from './api';
import { EventCard } from './EventCard';
import { EventPlanEditor } from './EventPlanEditor';
import type { TaskDraft } from './event-plan-utils';
import type { EventContribution, EventDraftParticipant, EventDraftTask, EventType } from './types';
import './CreateEventForm.css';

interface EventDetails {
  title: string;
  typeId: string;
  location: string;
  startsAt: string;
  endsAt: string;
  description: string;
}

const initialDetails: EventDetails = {
  title: '', typeId: '', location: '', startsAt: '', endsAt: '', description: '',
};

const MAX_ORGANIZERS = 299;
const DRAG_TYPE = 'application/x-aktiv-organizer';

function FieldTitle({ children, required = false }: { children: ReactNode; required?: boolean }) {
  return (
    <span className="event-builder__label-text">
      {children}
      {required && <span className="event-builder__required" aria-hidden="true"> *</span>}
    </span>
  );
}

function previewPoints(type: EventType | undefined, contribution: EventContribution) {
  if (!type) return '—';
  const percent = contribution === 'AUTHOR'
    ? type.authorPercent
    : contribution === 'DISTINGUISHED'
      ? type.activeOrgPercent
      : type.orgPercent;
  const points = Math.sign(type.defaultPoints) * Math.round(Math.abs(type.defaultPoints) * percent / 100);
  return `${points > 0 ? '+' : ''}${points}`;
}

export function CreateEventForm() {
  const navigate = useNavigate();
  const [details, setDetails] = useState(initialDetails);
  const [creatorId, setCreatorId] = useState<string | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [types, setTypes] = useState<EventType[]>([]);
  const [activists, setActivists] = useState<Activist[]>([]);
  const [participants, setParticipants] = useState<EventDraftParticipant[]>([]);
  const [tasks, setTasks] = useState<TaskDraft[]>([]);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([fetchEventTypes(), fetchActivists(), fetchEventAccess()])
      .then(([eventTypes, eventActivists, access]) => {
        if (!active) return;
        setCreatorId(access.activistId);
        setCanManage(access.canManage);
        setTypes(eventTypes.filter(type => !type.archivedAt));
        setActivists(eventActivists);
      })
      .catch((cause: Error) => { if (active) setError(cause.message); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  const selectedType = types.find(type => type.id === details.typeId);
  const creator = activists.find(activist => activist.id === creatorId);
  const selectedIds = useMemo(() => new Set(participants.map(item => item.activistId)), [participants]);
  const activistsById = useMemo(() => new Map(activists.map(item => [item.id, item])), [activists]);
  const remainingSlots = MAX_ORGANIZERS - participants.length;

  const availableActivists = useMemo(
    () => activists.filter(item => item.id !== creatorId && !selectedIds.has(item.id)),
    [activists, creatorId, selectedIds],
  );

  function updateDetails(patch: Partial<EventDetails>) {
    setDetails(current => ({ ...current, ...patch }));
  }

  function addOrganizers(ids: string[]) {
    setParticipants(current => {
      const existing = new Set(current.map(item => item.activistId));
      const additions: EventDraftParticipant[] = [];
      for (const id of ids) {
        if (current.length + additions.length >= MAX_ORGANIZERS) break;
        if (id === creatorId || existing.has(id) || !activistsById.has(id)) continue;
        existing.add(id);
        additions.push({ activistId: id, contribution: 'PARTICIPANT' });
      }
      return [...current, ...additions];
    });
  }

  function updateContribution(id: string, contribution: EventContribution) {
    setParticipants(current => current.map(item => item.activistId === id ? { ...item, contribution } : item));
  }

  function startDrag(event: DragEvent, id: string) {
    event.dataTransfer.setData(DRAG_TYPE, id);
    event.dataTransfer.effectAllowed = 'copy';
    setDraggingId(id);
  }

  function allowOrganizerDrop(event: DragEvent) {
    if (!draggingId || remainingSlots <= 0 || isSaving) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  }

  function dropOrganizer(event: DragEvent) {
    if (!draggingId) return;
    event.preventDefault();
    const id = event.dataTransfer.getData(DRAG_TYPE);
    if (!isSaving && id === draggingId) addOrganizers([id]);
    setDraggingId(null);
  }

  const assignees = activists.filter(person => person.id === creatorId || selectedIds.has(person.id));

  function removeOrganizer(id: string) {
    setParticipants(current => current.filter(item => item.activistId !== id));
    setTasks(current => current.map(task => task.assigneeActivistId === id
      ? { ...task, assigneeActivistId: null } : task));
  }

  function clearOrganizers() {
    setParticipants([]);
    setTasks(current => current.map(task => task.assigneeActivistId === creatorId
      ? task : { ...task, assigneeActivistId: null }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving || !creatorId || !selectedType) return;
    setError('');
    setIsSaving(true);

    try {
      const startsAt = new Date(details.startsAt);
      const endsAt = new Date(details.endsAt);

      if (!details.title.trim() || !details.location.trim() || !details.description.trim()) {
        throw new Error('Заполните название, место и описание мероприятия');
      }
      if (!Number.isFinite(startsAt.getTime()) || !Number.isFinite(endsAt.getTime()) || endsAt <= startsAt) {
        throw new Error('Окончание мероприятия должно быть позже начала');
      }
      if (tasks.some(task => !task.title.trim() || !task.dueDate)) {
        throw new Error('Заполните название и дату каждого пункта плана');
      }

      const eventRecord = await createEvent({
        title: details.title.trim(),
        typeId: details.typeId,
        location: details.location.trim(),
        description: details.description.trim(),
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        tasks: tasks.map((task, index): EventDraftTask => ({
          title: task.title.trim(),
          dueAt: dateAndOptionalTimeToIso(task.dueDate, task.dueTime, '23:59'),
          sortOrder: index,
          assigneeActivistId: task.assigneeActivistId ?? undefined,
        })),
        participants: participants.map(({ activistId, contribution }) => ({ activistId, contribution })),
      });

      navigate(`/events/${eventRecord.id}/workspace`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось создать мероприятие');
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) return <p className="applications-page__status">Загрузка данных…</p>;

  return (
    <form className="event-builder" onSubmit={handleSubmit}>
      <div className="event-builder__top">
        <section className="event-builder__section">
          <div className="event-builder__section-heading">
            <div>
              <h2>Карточка мероприятия</h2>
              <p>Поля со звёздочкой обязательны.</p>
            </div>
          </div>

          <div className="event-builder__fields">
            <label className="event-builder__field event-builder__field--wide">
              <FieldTitle required>Название мероприятия</FieldTitle>
              <input name="title" value={details.title} required maxLength={180}
                placeholder="Например: Выезд на природу"
                onChange={e => updateDetails({ title: e.target.value })} />
            </label>
            <label className="event-builder__field">
              <FieldTitle required>Тип мероприятия</FieldTitle>
              <select name="typeId" value={details.typeId} required onChange={e => updateDetails({ typeId: e.target.value })}>
                <option value="" disabled>Выберите тип</option>
                {types.map(type => <option key={type.id} value={type.id}>{type.name}</option>)}
              </select>
            </label>
            <label className="event-builder__field">
              <FieldTitle>Базовые баллы</FieldTitle>
              <input value={selectedType?.defaultPoints ?? ''} readOnly placeholder="Выберите тип" />
            </label>
            {types.length === 0 && <p className="event-builder__hint event-builder__field--wide">Сначала создайте тип мероприятия в панели управления.</p>}

            <label className="event-builder__field event-builder__field--wide">
              <FieldTitle required>Место проведения</FieldTitle>
              <input name="location" value={details.location} required maxLength={250}
                placeholder="Корпус, аудитория, адрес…"
                onChange={e => updateDetails({ location: e.target.value })} />
            </label>
            <label className="event-builder__field">
              <FieldTitle required>Дата и время начала</FieldTitle>
              <input name="startsAt" type="datetime-local" value={details.startsAt} required
                onChange={e => updateDetails({ startsAt: e.target.value })} />
            </label>
            <label className="event-builder__field">
              <FieldTitle required>Дата и время окончания</FieldTitle>
              <input name="endsAt" type="datetime-local" value={details.endsAt} required
                min={details.startsAt || undefined}
                onChange={e => updateDetails({ endsAt: e.target.value })} />
            </label>
            <label className="event-builder__field event-builder__field--wide">
              <FieldTitle required>Описание</FieldTitle>
              <textarea name="description" rows={5} value={details.description} required maxLength={5000}
                placeholder="Что будет происходить?"
                onChange={e => updateDetails({ description: e.target.value })} />
            </label>
          </div>
        </section>

        <section className="event-builder__section event-builder__preview">
          <div className="event-builder__section-heading">
            <div>
              <h2>Предпросмотр</h2>
              <p>Так карточка будет выглядеть для гостей.</p>
            </div>
          </div>
          <div className="event-builder__preview-card">
            <EventCard event={{
              id: 'preview',
              title: details.title.trim() || 'Название мероприятия',
              description: details.description.trim() || 'Здесь появится описание мероприятия.',
              location: details.location.trim() || null,
              startsAt: details.startsAt,
              endsAt: details.endsAt,
            }} />
          </div>
        </section>
      </div>

      <section className="event-builder__section">
        <div className="event-builder__section-heading">
          <h2>Добавить организаторов</h2>
          <p>Нажмите на активиста или перетащите его в состав ниже.</p>
        </div>
        <OrganizerSearchList people={availableActivists} disabled={isSaving}
          remainingSlots={remainingSlots} bulk compact onAdd={addOrganizers}
          onDragStart={startDrag} onDragEnd={() => setDraggingId(null)} />
      </section>

      <section className={`event-builder__section event-builder__roster${draggingId && remainingSlots > 0 ? ' is-drop-ready' : ''}`}
        onDragOver={allowOrganizerDrop} onDrop={dropOrganizer}>
        <div className="event-builder__section-heading event-builder__section-heading--action">
          <div>
            <h2>Вес организаторов <span className="event-builder__count">{participants.length + (creatorId ? 1 : 0)}</span></h2>
            <p>Нажмите на метку, чтобы изменить вклад организатора.</p>
          </div>
          {participants.length > 0 && (
            <button type="button" className="event-builder__text-remove" disabled={isSaving}
              onClick={() => {
                if (window.confirm('Убрать всех добавленных организаторов? Автор останется в составе.')) clearOrganizers();
              }}>
              Очистить
            </button>
          )}
        </div>
        <div className="event-builder__roster-list">
          {creatorId ? (
            <div className="event-builder__roster-item">
              <OrganizerRow person={creator?.user ?? { surname: 'Вы', name: '' }}
                photoUrl={creator?.photoUrl} color={creator?.user.departments?.[0]?.department.color}>
                <ContributionPicker value="AUTHOR" editable={false}
                  label={`Автор · ${previewPoints(selectedType, 'AUTHOR')} баллов`} />
              </OrganizerRow>
            </div>
          ) : <p className="event-builder__hint">Для создания мероприятия необходим профиль активиста.</p>}
          {participants.map(participant => {
            const activist = activistsById.get(participant.activistId);
            if (!activist) return null;
            return (
              <div className="event-builder__roster-item" key={participant.activistId}>
                <OrganizerRow person={activist.user} photoUrl={activist.photoUrl}
                  color={activist.user.departments?.[0]?.department.color}>
                  <ContributionPicker value={participant.contribution} canChooseAuthor={canManage}
                    disabled={isSaving}
                    label={`${eventPersonName(activist.user)}: ${contributionLabels[participant.contribution]}. Изменить метку. ${previewPoints(selectedType, participant.contribution)} баллов`}
                    onChange={value => updateContribution(participant.activistId, value)} />
                  <DeleteButton className="event-builder__remove-organizer"
                    aria-label={`Убрать ${eventPersonName(activist.user)}`} disabled={isSaving}
                    onClick={() => removeOrganizer(participant.activistId)} />
                </OrganizerRow>
              </div>
            );
          })}
          {participants.length === 0 && (
            <div className="event-builder__drop-empty">Добавленные организаторы появятся здесь.</div>
          )}
        </div>
        {remainingSlots <= 0 && <p className="event-builder__hint">Достигнут лимит организаторов.</p>}
      </section>

      <EventPlanEditor tasks={tasks} onChange={setTasks} assignees={assignees} disabled={isSaving} />

      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="event-builder__footer">
        <span>После создания откроется рабочий стол мероприятия. Баллы начислятся автоматически.</span>
        <button type="submit" className="apply-submit" disabled={isSaving || !selectedType || !creatorId}>
          {isSaving ? 'Сохраняем…' : 'Создать мероприятие'}
        </button>
      </div>
    </form>
  );
}
