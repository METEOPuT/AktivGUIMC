import type { PendingApplication } from './types';
import './ApplicationCard.css';

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ApplicationCard({ application }: { application: PendingApplication }) {
  const fullName = [application.surname, application.name, application.patronymic]
    .filter(Boolean)
    .join(' ');

  return (
    <article className="application-card">
      <header className="application-card__header">
        <h3>{fullName}</h3>
        <span className="application-card__date">
          {formatDate(application.createdAt)}
        </span>
      </header>

      <dl className="application-card__fields">
        <div>
          <dt>Email</dt>
          <dd><a href={`mailto:${application.email}`}>{application.email}</a></dd>
        </div>
        <div>
          <dt>Телефон</dt>
          <dd><a href={`tel:${application.phone}`}>{application.phone}</a></dd>
        </div>
        <div>
          <dt>Telegram</dt>
          <dd>
            <a
              href={`https://t.me/${application.tg.replace(/^@/, '')}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {application.tg}
            </a>
          </dd>
        </div>
      </dl>
    </article>
  );
}