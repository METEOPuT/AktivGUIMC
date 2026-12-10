import { useEffect, useState } from 'react';
import { fetchEvents } from '../features/events/api';
import type { Event } from '../features/events/types';
import { EventCard } from '../features/events/EventCard';
import './EventsPage.css';

export function EventsPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchEvents()
      .then((data) => setEvents(data))
      .catch((e) => setError(e.message))
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) return <p className="applications-page__status">Загрузка…</p>;

  return (
    <main className="applications-page">
      <header className="applications-page__header">
        <h1>Календарь мероприятий</h1>
        <p>Всего событий: {events.length}</p>
      </header>

      {error && <p className="form-error">{error}</p>}

      {events.length === 0 ? (
        <p className="applications-page__status">Мероприятий пока нет.</p>
      ) : (
        <div className="events-grid">
          {events.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      )}
    </main>
  );
}