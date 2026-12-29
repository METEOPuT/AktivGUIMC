import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchActivists } from '../activists/api';
import type { Activist } from '../activists/types';
import { dateAndOptionalTimeToIso } from './date-utils';
import { createEvent, fetchEventTypes } from './api';
import type {
  EventContribution,
  EventDraftParticipant,
  EventDraftTask,
  EventType,
} from './types';
import './CreateEventForm.css';

interface TaskDraft {
  key: string;
  title: string;
  dueDate: string;
  dueTime: string;
}

interface ParticipantDraft extends EventDraftParticipant {
  key: string;
}

const contributionLabels: Record<EventContribution, string> = {
  PARTICIPANT: 'Организатор',
  AUTHOR: 'Автор',
  DISTINGUISHED: 'Активный организатор',
};

function activistName(activist: Activist) {
  const { surname, name, patronymic } = activist.user;
  return [surname, name, patronymic].filter(Boolean).join(' ');
}

export function CreateEventForm() {
  const navigate = useNavigate();
  const [types, setTypes] = useState<EventType[]>([]);
  const [activists, setActivists] = useState<Activist[]>([]);
  const [tasks, setTasks] = useState<TaskDraft[]>([]);
  const [participants, setParticipants] = useState<ParticipantDraft[]>([]);
  const [selectedActivistId, setSelectedActivistId] = useState('');
  const [newContribution, setNewContribution] =
    useState<EventContribution>('PARTICIPANT');
  const [newRole, setNewRole] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([fetchEventTypes(), fetchActivists()])
      .then(([eventTypes, eventActivists]) => {
        setTypes(eventTypes);
        setActivists(eventActivists);
      })
      .catch((cause: Error) => setError(cause.message))
      .finally(() => setIsLoading(false));
  }, []);

  const availableActivists = useMemo(
    () =>
      activists.filter(
        (activist) =>
          !participants.some(
            (participant) => participant.activistId === activist.id,
          ),
      ),
    [activists, participants],
  );

  function addTask() {
    setTasks((current) => [
      ...current,
      {
        key: crypto.randomUUID(),
        title: '',
        dueDate: '',
        dueTime: '',
      },
    ]);
  }

  function updateTask(key: string, patch: Partial<TaskDraft>) {
    setTasks((current) =>
      current.map((task) =>
        task.key === key ? { ...task, ...patch } : task,
      ),
    );
  }

  function addParticipant() {
    if (!selectedActivistId) return;

    setParticipants((current) => [
      ...current,
      {
        key: crypto.randomUUID(),
        activistId: selectedActivistId,
        contribution: newContribution,
        eventRole: newRole.trim(),
      },
    ]);

    setSelectedActivistId('');
    setNewRole('');
    setNewContribution('PARTICIPANT');
  }

  function updateParticipant(
    key: string,
    patch: Partial<ParticipantDraft>,
  ) {
    setParticipants((current) =>
      current.map((participant) =>
        participant.key === key
          ? { ...participant, ...patch }
          : participant,
      ),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setIsSaving(true);

    const formData = new FormData(event.currentTarget);
    const validTasks = tasks.filter((task) => task.title.trim());

    try {
      const eventRecord = await createEvent({
        title: String(formData.get('title') ?? '').trim(),
        typeId: String(formData.get('typeId') ?? ''),
        points: Number(formData.get('points')),
        location: String(formData.get('location') ?? '').trim(),
        description: String(formData.get('description') ?? '').trim(),
        startsAt: dateAndOptionalTimeToIso(
          String(formData.get('startsAt') ?? ''),
          String(formData.get('startsTime') ?? ''),
          '00:00',
        ),
        endsAt: dateAndOptionalTimeToIso(
          String(formData.get('endsAt') ?? ''),
          String(formData.get('endsTime') ?? ''),
          '23:59',
        ),
        tasks: validTasks.map(
          (task, index): EventDraftTask => ({
            title: task.title.trim(),
            dueAt: dateAndOptionalTimeToIso(
              task.dueDate,
              task.dueTime,
              '23:59',
            ),
            sortOrder: index,
          }),
        ),
        participants: participants.map(
          ({ activistId, contribution, eventRole }) => ({
            activistId,
            contribution,
            eventRole: eventRole?.trim() || undefined,
          }),
        ),
      });

      navigate(`/events/${eventRecord.id}/workspace`);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Не удалось создать мероприятие',
      );
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) {
    return (
      <p className="applications-page__status">
        Загрузка данных конструктора…
      </p>
    );
  }

  return (
    <form className="event-builder" onSubmit={handleSubmit}>
      <section className="event-builder__section">
        <div className="event-builder__section-heading">
          <span className="event-builder__step">01</span>
          <div>
            <h2>Карточка мероприятия</h2>
            <p>
              Основная информация для календаря и страницы мероприятия.
            </p>
          </div>
        </div>

        <div className="event-builder__fields">
          <label className="event-builder__field event-builder__field--wide">
            Название мероприятия <span>*</span>
            <input
              name="title"
              required
              maxLength={180}
              placeholder="Например: Выезд на природу"
            />
          </label>

          <label className="event-builder__field">
            Тип мероприятия <span>*</span>
            <select name="typeId" required defaultValue="">
              <option value="" disabled>Выберите тип</option>
              {types.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </select>
          </label>

          <label className="event-builder__field">
            Баллы
            <input name="points" type="number" defaultValue={100} />
          </label>

          <label className="event-builder__field">
            Место проведения
            <input
              name="location"
              maxLength={250}
              placeholder="Корпус, аудитория, адрес…"
            />
          </label>

          <label className="event-builder__field">
            Дата начала <span>*</span>
            <input name="startsAt" type="date" required />
          </label>

          <label className="event-builder__field">
            Время начала
            <input name="startsTime" type="time" />
          </label>

          <label className="event-builder__field">
            Дата окончания <span>*</span>
            <input name="endsAt" type="date" required />
          </label>

          <label className="event-builder__field">
            Время окончания
            <input name="endsTime" type="time" />
          </label>

          <label className="event-builder__field event-builder__field--wide">
            Описание
            <textarea
              name="description"
              rows={3}
              maxLength={5000}
              placeholder="Что будет происходить?"
            />
          </label>
        </div>
      </section>

      <section className="event-builder__section">
        <div className="event-builder__section-heading">
          <span className="event-builder__step">02</span>
          <div>
            <h2>План и сроки</h2>
            <p>Дата обязательна, время можно оставить пустым.</p>
          </div>
          <button
            type="button"
            className="event-builder__add-button"
            onClick={addTask}
          >
            + Добавить пункт
          </button>
        </div>

        {tasks.length === 0 ? (
          <div className="event-builder__empty">
            Пока нет пунктов. Добавьте первый этап плана.
          </div>
        ) : (
          <div className="event-builder__task-list">
            {tasks.map((task, index) => (
              <div className="event-builder__task-row" key={task.key}>
                <span className="event-builder__task-index">
                  {String(index + 1).padStart(2, '0')}
                </span>

                <label className="event-builder__field event-builder__task-title">
                  <span className="sr-only">Название пункта</span>
                  <input
                    value={task.title}
                    onChange={(inputEvent) =>
                      updateTask(task.key, {
                        title: inputEvent.target.value,
                      })
                    }
                    required
                    maxLength={180}
                    placeholder="Например: Обсуждение плана"
                  />
                </label>

                <label className="event-builder__field event-builder__task-date">
                  Дата <span>*</span>
                  <input
                    aria-label="Дата пункта плана"
                    type="date"
                    value={task.dueDate}
                    required
                    onChange={(inputEvent) =>
                      updateTask(task.key, {
                        dueDate: inputEvent.target.value,
                      })
                    }
                  />
                </label>

                <label className="event-builder__field">
                  Время
                  <input
                    aria-label="Время пункта плана, необязательно"
                    type="time"
                    value={task.dueTime}
                    onChange={(inputEvent) =>
                      updateTask(task.key, {
                        dueTime: inputEvent.target.value,
                      })
                    }
                  />
                </label>

                <button
                  type="button"
                  className="event-builder__icon-button"
                  aria-label="Удалить пункт плана"
                  onClick={() =>
                    setTasks((current) =>
                      current.filter((item) => item.key !== task.key),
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

      <section className="event-builder__section">
        <div className="event-builder__section-heading">
          <span className="event-builder__step">03</span>
          <div>
            <h2>Команда мероприятия</h2>
            <p>
              Добавляйте активистов. Их вклад и рабочие роли относятся
              только к этому мероприятию.
            </p>
          </div>
        </div>

        <div className="event-builder__participant-add">
          <label className="event-builder__field">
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
                  {activistName(activist)}
                </option>
              ))}
            </select>
          </label>

          <label className="event-builder__field">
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

          <label className="event-builder__field">
            Рабочая роль
            <input
              value={newRole}
              onChange={(inputEvent) => setNewRole(inputEvent.target.value)}
              maxLength={100}
              placeholder="Например: видеограф"
            />
          </label>

          <button
            type="button"
            className="event-builder__add-button"
            onClick={addParticipant}
            disabled={!selectedActivistId}
          >
            + Добавить
          </button>
        </div>

        {participants.length > 0 && (
          <div className="event-builder__members">
            {participants.map((participant) => {
              const activist = activists.find(
                (item) => item.id === participant.activistId,
              );

              if (!activist) return null;

              return (
                <div
                  className="event-builder__member"
                  key={participant.key}
                >
                  <div className="event-builder__member-name">
                    <strong>{activistName(activist)}</strong>
                    <span>{activist.user.tg}</span>
                  </div>

                  <label className="event-builder__field">
                    Вклад
                    <select
                      value={participant.contribution}
                      onChange={(inputEvent) =>
                        updateParticipant(participant.key, {
                          contribution: inputEvent.target.value as EventContribution,
                        })
                      }
                    >
                      {Object.entries(contributionLabels).map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                  </label>

                  <label className="event-builder__field">
                    Роль в мероприятии
                    <input
                      value={participant.eventRole ?? ''}
                      onChange={(inputEvent) =>
                        updateParticipant(participant.key, {
                          eventRole: inputEvent.target.value,
                        })
                      }
                      maxLength={100}
                      placeholder="Например: стоит на точке 1"
                    />
                  </label>

                  <button
                    type="button"
                    className="event-builder__icon-button"
                    aria-label={`Убрать ${activistName(activist)} из состава`}
                    onClick={() =>
                      setParticipants((current) =>
                        current.filter(
                          (item) => item.key !== participant.key,
                        ),
                      )
                    }
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {activists.length === 0 && (
          <p className="event-builder__hint">
            Список активистов пуст. Сначала добавьте активистов через
            раздел заявок.
          </p>
        )}
      </section>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <div className="event-builder__footer">
        <span>После создания откроется рабочий стол мероприятия.</span>
        <button
          type="submit"
          className="apply-submit"
          disabled={isSaving || types.length === 0}
        >
          {isSaving ? 'Сохраняем…' : 'Создать мероприятие'}
        </button>
      </div>
    </form>
  );
}