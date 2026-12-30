import { useState, type CSSProperties, type ReactNode } from 'react';
import './RowCard.css';

interface RowCardProps {
  surname: string;
  name: string;
  patronymic?: string | null;
  photoUrl?: string | null;
  color?: string | null;
  children?: ReactNode;
}

function resolveColor(color?: string | null): string {
  if (!color) {
    return 'var(--gray-100)';
  }

  // Поддержка старого формата цвета, например blue.
  const token = color.startsWith('--')
    ? color
    : `--${color}-500`;

  if (!/^--[a-zA-Z][a-zA-Z0-9_-]*$/.test(token)) {
    return 'var(--gray-100)';
  }

  return `var(${token}, var(--gray-100))`;
}

export function RowCard({
  surname,
  name,
  patronymic,
  photoUrl,
  color,
  children,
}: RowCardProps) {
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);

  const fullName = [surname, name, patronymic]
    .filter(Boolean)
    .join(' ');

  const initials = (
    (surname[0] ?? '') +
    (name[0] ?? '')
  ).toUpperCase();

  const style = {
    '--row-card-color': resolveColor(color),
  } as CSSProperties;

  return (
    <div className="row-card" style={style}>
      <div className="row-card__avatar" aria-hidden="true">
        {photoUrl && photoUrl !== failedPhoto ? (
          <img
            src={photoUrl}
            alt=""
            loading="lazy"
            onError={() => setFailedPhoto(photoUrl)}
          />
        ) : (
          <span>{initials}</span>
        )}
      </div>

      <div className="row-card__person">
        <span className="row-card__name" title={fullName}>
          {fullName}
        </span>
      </div>

      {children && (
        <div className="row-card__details">
          {children}
        </div>
      )}
    </div>
  );
}