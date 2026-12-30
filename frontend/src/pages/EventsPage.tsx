import { useEffect, useState } from 'react';
import { fetchPublicEvents } from '../features/events/api';
import type { PublicEvent } from '../features/events/types';
import { EventCard } from '../features/events/EventCard';
import './EventsPage.css';

export function EventsPage() {
  const [events, setEvents] = useState<PublicEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    fetchPublicEvents()
      .then(data => { if (active) setEvents(data); })
      .catch((cause: Error) => { if (active) setError(cause.message); })
      .finally(() => { if (active) setIsLoading(false); });

    return () => { active = false; };
  }, []);

  return (
    <section className="events-page">
      <header className="management__header">
        <h1>Мероприятия</h1>
      </header>

      {isLoading ? <p className="management__empty">Загрузка…</p>
        : error ? <p className="management__error" role="alert">{error}</p>
        : events.length === 0 ? <p className="management__empty">Мероприятий пока нет.</p>
        : <div className="events-grid">
            {events.map(event => <EventCard key={event.id} event={event} />)}
          </div>}
    </section>
  );
}
