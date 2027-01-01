import { useEffect, useMemo, useState } from 'react';
import { fetchPublicEvents } from '../features/events/api';
import type { PublicEvent } from '../features/events/types';
import { EventCard } from '../features/events/EventCard';
import './EventsPage.css';

interface EventMonth {
  key: number;
  label: string;
  events: PublicEvent[];
}

function monthKey(date: Date) {
  return date.getFullYear() * 12 + date.getMonth();
}

function monthLabel(key: number) {
  const date = new Date(Math.floor(key / 12), key % 12, 1);
  const label = new Intl.DateTimeFormat('ru-RU', { month: 'long' }).format(date);
  return label.charAt(0).toLocaleUpperCase('ru-RU') + label.slice(1) + ' ' + date.getFullYear();
}

function groupByMonth(events: PublicEvent[]): EventMonth[] {
  const months = new Map<number, PublicEvent[]>();
  const currentMonth = monthKey(new Date());

  for (const event of events) {
    const date = new Date(event.startsAt);
    if (!Number.isFinite(date.getTime())) continue;
    const key = monthKey(date);
    const group = months.get(key) ?? [];
    group.push(event);
    months.set(key, group);
  }

  // Показываем промежуточные пустые месяцы и текущий месяц.
  const keys = [...months.keys(), currentMonth];
  const first = Math.min(...keys);
  const last = Math.max(...keys);
  const result: EventMonth[] = [];

  for (let key = last; key >= first; key--) {
    const items = months.get(key) ?? [];
    result.push({
      key,
      label: monthLabel(key),
      events: items.sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime()),
    });
  }

  return result;
}

export function EventsPage() {
  const [events, setEvents] = useState<PublicEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const months = useMemo(() => groupByMonth(events), [events]);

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
        : <div className="events-months">
            {months.map(month => (
              <section key={month.key} className="events-month" aria-labelledby={`event-month-${month.key}`}>
                <h2 id={`event-month-${month.key}`} className="events-month__title">{month.label}</h2>
                {month.events.length > 0 ? (
                  <div className="events-grid">
                    {month.events.map(event => <EventCard key={event.id} event={event} />)}
                  </div>
                ) : (
                  <div className="events-month__empty">
                    <div className="events-month__empty-icon" aria-hidden="true">
                      <svg width="35" height="35" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="5" width="18" height="16" rx="3" />
                        <path d="M7 3v4M17 3v4M3 10h18M8 15h.01M16 15h.01M9 17.5c1.7 1.5 4.3 1.5 6 0" />
                      </svg>
                    </div>
                    <div>
                      <h3>У календаря небольшая передышка :)</h3>
                      <p>В этом месяце мероприятий нет.</p>
                    </div>
                  </div>
                )}
              </section>
            ))}
          </div>}
    </section>
  );
}
