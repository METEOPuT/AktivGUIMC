import { useEffect, useState } from 'react';
import { fetchUpcomingBirthdays } from '../features/activists/api';
import type { BirthdayUser } from '../features/activists/types';
import './BirthdaysPage.css';

// Вспомогательная функция для получения дней до следующего ДР
function getDaysUntilBirthday(birthDate: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0); // Обнуляем время для точного расчета дней

  const bday = new Date(birthDate);
  const thisYearBday = new Date(today.getFullYear(), bday.getMonth(), bday.getDate());

  // Если ДР в этом году уже прошел, берем следующий год
  if (thisYearBday < today) {
    thisYearBday.setFullYear(today.getFullYear() + 1);
  }

  const diffTime = thisYearBday.getTime() - today.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

// Красивое форматирование (например, "15 августа")
function formatBday(birthDate: string) {
  return new Date(birthDate).toLocaleDateString('ru-RU', { month: 'long', day: 'numeric' });
}

export function BirthdaysPage() {
  const [birthdays, setBirthdays] = useState<BirthdayUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchUpcomingBirthdays()
      .then((data) => {
        // Сортируем по количеству дней до ДР
        const sorted = data.sort((a, b) => getDaysUntilBirthday(a.birthDate) - getDaysUntilBirthday(b.birthDate));
        setBirthdays(sorted);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) return <p className="applications-page__status">Загрузка…</p>;

  return (
    <main className="applications-page">
      <header className="applications-page__header">
        <h1>Ближайшие Дни Рождения</h1>
        <p>Не забудьте поздравить коллег!</p>
      </header>

      {error && <p className="form-error">{error}</p>}

      <div className="birthdays-list">
        {birthdays.map((user) => {
          const daysLeft = getDaysUntilBirthday(user.birthDate);
          const fullName = [user.surname, user.name, user.patronymic].filter(Boolean).join(' ');
          
          return (
            <div key={user.id} className="birthday-card">
              {user.activist?.photoUrl ? (
                <img src={user.activist.photoUrl} alt={fullName} className="birthday-card__avatar" />
              ) : (
                <div className="birthday-card__avatar birthday-card__avatar--placeholder">
                  {user.surname[0]}{user.name[0]}
                </div>
              )}
              
              <div className="birthday-card__info">
                <h3>{fullName}</h3>
                <p className="birthday-card__date">{formatBday(user.birthDate)}</p>
              </div>

              <div className={`birthday-card__days ${daysLeft === 0 ? 'is-today' : daysLeft <= 7 ? 'is-soon' : ''}`}>
                {daysLeft === 0 ? 'Сегодня! 🎉' : daysLeft === 1 ? 'Завтра' : `Через ${daysLeft} дн.`}
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}