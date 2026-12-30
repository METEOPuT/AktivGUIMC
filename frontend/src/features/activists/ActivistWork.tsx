import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { DashboardEvent } from './types';

function deadline(value: string, now: number) {
  const date = new Date(value);
  const today = new Date(now);
  if (date.toDateString() === today.toDateString()) return 'Сегодня';
  today.setDate(today.getDate() + 1);
  if (date.toDateString() === today.toDateString()) return 'Завтра';
  return date.toLocaleDateString('ru-RU');
}

export function ActivistWork({ events }: { events: DashboardEvent[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [now] = useState(Date.now);
  const tasks = events.flatMap(event => event.tasks.map(task => ({ ...task, event })))
    .sort((a, b) => (a.dueAt ? Date.parse(a.dueAt) : Infinity) - (b.dueAt ? Date.parse(b.dueAt) : Infinity));
  const taskCards = tasks.map(({ id, title, dueAt, event }) => {
    const label = dueAt ? deadline(dueAt, now) : 'Без срока';
    const urgent = dueAt && Date.parse(dueAt) <= now;
    const tone = urgent || label === 'Сегодня' ? 'red' : label === 'Завтра' ? 'gold' : undefined;
    return (
      <Link key={id} className="activist-home__card" to={`/events/${event.id}/workspace`} data-tone={tone}>
        <strong>{title}</strong>
        <span>{event.title}</span>
        <span>{label}</span>
      </Link>
    );
  });

  return (
    <section className="activist-home__work">
      <h2>Работа</h2>
      <section className="activist-home__panel">
        <h3>Ближайшие мероприятия</h3>
        <div className="activist-home__cards">
          {events.slice(0, 3).map(event => (
            <Link key={event.id} className="activist-home__card" to={`/events/${event.id}/workspace`}
              data-tone={event.status === 'IN_PROGRESS' ? 'gold' : 'blue'}>
              <strong>{event.type.name}</strong>
              <span>{event.title}</span>
              <strong>{event.status === 'IN_PROGRESS' ? 'В процессе' : 'Подготовка'}</strong>
              <span>{event.points > 0 ? "+" : ""}{event.points} баллов<br />{new Date(event.startsAt).toLocaleDateString('ru-RU')}</span>
            </Link>
          ))}
          {!events.length && <p>Нет ближайших мероприятий</p>}
        </div>
        <Link className="activist-home__pill" to="/events">Все мероприятия</Link>
      </section>
      <section className="activist-home__panel activist-home__tasks">
        <h3>Срочные задания</h3>
        <div className="activist-home__cards">
          {taskCards.slice(0, 3)}
          {!tasks.length && <p>Нет срочных заданий</p>}
        </div>
        <button className="activist-home__pill" onClick={() => dialog.current?.showModal()}>
          Все задания
        </button>
      </section>
      <dialog ref={dialog} aria-label="Все задания">
        <h2>Все задания</h2>
        {taskCards.length ? taskCards : <p>Заданий пока нет</p>}
        <button className="activist-home__pill" onClick={() => dialog.current?.close()}>Закрыть</button>
      </dialog>
    </section>
  );
}
