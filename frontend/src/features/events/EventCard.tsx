import type { Event } from './types';
import './EventCard.css';

export function EventCard({ event }: { event: Event }) {
  const startDate = new Date(event.startsAt);
  const endDate = new Date(event.endsAt);

  // Форматируем дату красиво (например, "15 декабря, 18:00")
  const formatDate = (date: Date) => {
    return date.toLocaleString('ru-RU', {
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // Определяем цвет статуса
  const statusColors = {
    PREPARATION: { bg: 'var(--blue-50)', text: 'var(--color-primary)', label: 'Подготовка' },
    IN_PROGRESS: { bg: 'var(--yellow-50)', text: 'var(--color-warning)', label: 'В процессе' },
    COMPLETED: { bg: 'var(--green-50)', text: 'var(--color-success)', label: 'Завершено' },
    CANCELLED: { bg: 'var(--red-50)', text: 'var(--color-danger)', label: 'Отменено' },
  };

  const statusStyle = statusColors[event.status];

  return (
    <article className="event-card">
      <div className="event-card__cover">
        {event.coverUrl ? (
          <img src={event.coverUrl} alt={event.title} />
        ) : (
          <div className="event-card__cover--placeholder">
            {event.type.name}
          </div>
        )}
      </div>

      <div className="event-card__content">
        <div className="event-card__header">
          <span 
            className="event-card__status" 
            style={{ background: statusStyle.bg, color: statusStyle.text }}
          >
            {statusStyle.label}
          </span>
          <span className="event-card__points">{event.points} баллов</span>
        </div>

        <h3 className="event-card__title">{event.title}</h3>
        
        <p className="event-card__date">
          📅 {formatDate(startDate)} {startDate.toDateString() !== endDate.toDateString() && `— ${formatDate(endDate)}`}
        </p>
        
        {event.location && (
          <p className="event-card__location">📍 {event.location}</p>
        )}

        <div className="event-card__footer">
          <span className="event-card__type">{event.type.name}</span>
          <span className="event-card__participants">
            👥 {event._count.participants} участников
          </span>
        </div>
      </div>
    </article>
  );
}