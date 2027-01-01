import { Link } from 'react-router-dom';
import type { Event, PublicEvent } from './types';
import './EventCard.css';

const statusLabels = {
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

function PublicEventCard({ event }: { event: PublicEvent }) {
  function dateValue(value: string) {
    if (!value || !Number.isFinite(new Date(value).getTime())) return 'Дата и время не указаны';
    return <time dateTime={new Date(value).toISOString()}>{formatDate(value)}</time>;
  }

  return (
    <article className="event-card event-card--public">
      <div className="event-card__summary">
        <h3>{event.title}</h3>
        {event.description && <p className="event-card__description">{event.description}</p>}
      </div>
      <div className="event-card__details event-card__public-details">
        <dl>
          <div>
            <dt>Место проведения</dt>
            <dd>{event.location || 'Место не указано'}</dd>
          </div>
          <div>
            <dt>Начало</dt>
            <dd>{dateValue(event.startsAt)}</dd>
          </div>
          <div>
            <dt>Окончание</dt>
            <dd>{dateValue(event.endsAt)}</dd>
          </div>
        </dl>
      </div>
    </article>
  );
}

interface EventCardProps {
  event: PublicEvent | Event;
  management?: boolean;
}

export function EventCard({
  event, management = false,
}: EventCardProps) {
  if (!('points' in event)) return <PublicEventCard event={event} />;
  const internal = event;

  return (
    <article className="event-card">
      <div className="event-card__summary">
        <h3>{event.title}</h3>
        {internal && <p className="event-card__type">{internal.type.name}</p>}
        {event.description && <p className="event-card__description">{event.description}</p>}

        {internal && (
          <div className="event-card__internal">
            <span className="event-card__status">{statusLabels[internal.status]}</span>
            <span>Участников: {internal._count.participants}</span>
            <strong>{internal.points} баллов</strong>
            <small>Базовая стоимость</small>
            {internal.teamSummary && (
              <>
                <span>Организаторы: {internal.teamSummary.orgs} · Активные организаторы: {internal.teamSummary.activeOrgs}</span>
                {internal.teamSummary.authors.length > 0 && <span>Авторы: {internal.teamSummary.authors.join(', ')}</span>}
              </>
            )}
            {internal._count.tasks !== undefined && <span>Задач: {internal._count.tasks}</span>}
          </div>
        )}
      </div>

      <div className="event-card__details">
        {internal && <h4>Информация о мероприятии</h4>}
        <dl>
          <div>
            <dt>Место проведения</dt>
            <dd>{event.location || 'Не указано'}</dd>
          </div>
          <div>
            <dt>Начало</dt>
            <dd><time dateTime={event.startsAt}>{formatDate(event.startsAt)}</time></dd>
          </div>
          <div>
            <dt>Окончание</dt>
            <dd><time dateTime={event.endsAt}>{formatDate(event.endsAt)}</time></dd>
          </div>
        </dl>
        {internal && (
          <div className="event-card__actions">
            <Link className="event-card__open" to={management ? `/management/events/${event.id}` : `/events/${event.id}/workspace`}>
              {management ? 'Управление мероприятием' : 'Рабочий стол'}
            </Link>
          </div>
        )}
      </div>
    </article>
  );
}
