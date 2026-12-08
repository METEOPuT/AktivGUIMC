import type { Activist } from './types';
import './ActivistCard.css';

export function ActivistCard({ activist }: { activist: Activist }) {
  const { user } = activist;
  const fullName = [user.surname, user.name, user.patronymic]
    .filter(Boolean)
    .join(' ');

  // Генерируем красивый фон для аватарки-заглушки на основе имени
  const initials = `${user.surname[0]}${user.name[0]}`.toUpperCase();
  
  return (
    <article className="activist-card">
      <div className="activist-card__avatar-container">
        {activist.photoUrl ? (
          <img 
            src={activist.photoUrl} 
            alt={fullName} 
            className="activist-card__avatar" 
            loading="lazy"
          />
        ) : (
          <div className="activist-card__avatar activist-card__avatar--placeholder">
            {initials}
          </div>
        )}
      </div>

      <div className="activist-card__info">
        <h3 className="activist-card__name">{fullName}</h3>
        
        <div className="activist-card__rating">
          <span className="activist-card__rating-label">Рейтинг:</span>
          <span className="activist-card__rating-value">{activist.rating}</span>
        </div>

        <a 
          href={`https://t.me/${user.tg.replace(/^@/, '')}`} 
          target="_blank" 
          rel="noopener noreferrer"
          className="activist-card__tg"
        >
          {user.tg}
        </a>
      </div>
    </article>
  );
}