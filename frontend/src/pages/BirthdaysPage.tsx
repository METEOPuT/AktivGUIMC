import { useEffect, useState } from 'react';
import { RowCard } from '../components/RowCard';
import { fetchUpcomingBirthdays } from '../features/activists/api';
import type { BirthdayUser } from '../features/activists/types';
import './BirthdaysPage.css';

function getDaysUntilBirthday(birthDate: string): number {
  const today = new Date();
  const birthday = new Date(birthDate);

  const year = today.getFullYear();
  const month = birthday.getUTCMonth();
  const day = birthday.getUTCDate();

  const todayTime = Date.UTC(
    year,
    today.getMonth(),
    today.getDate(),
  );

  let birthdayTime = Date.UTC(year, month, day);

  if (birthdayTime < todayTime) {
    birthdayTime = Date.UTC(year + 1, month, day);
  }

  return Math.round((birthdayTime - todayTime) / 86_400_000);
}

function formatBirthday(birthDate: string): string {
  return new Date(birthDate).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
}

function formatDaysLeft(days: number): string {
  if (days === 0) return 'Сегодня! 🎉';
  if (days === 1) return 'Завтра';

  const lastDigit = days % 10;
  const lastTwoDigits = days % 100;

  let word = 'дней';

  if (lastTwoDigits < 11 || lastTwoDigits > 14) {
    if (lastDigit === 1) {
      word = 'день';
    } else if (lastDigit >= 2 && lastDigit <= 4) {
      word = 'дня';
    }
  }

  return `Через ${days} ${word}`;
}

export function BirthdaysPage() {
  const [birthdays, setBirthdays] = useState<BirthdayUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    fetchUpcomingBirthdays()
      .then((data) => {
        if (!active) return;

        const sorted = [...data].sort(
          (a, b) =>
            getDaysUntilBirthday(a.birthDate) -
            getDaysUntilBirthday(b.birthDate),
        );

        setBirthdays(sorted);
      })
      .catch((requestError: Error) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="birthdays-page">
      <header className="birthdays-page__header">
        <h1>Ближайшие дни рождения</h1>
        <p>Не забудьте поздравить коллег!</p>
      </header>

      {isLoading ? (
        <p className="birthdays-page__status">
          Загрузка…
        </p>
      ) : error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : birthdays.length === 0 ? (
        <p className="birthdays-page__status">
          Дни рождения пока не найдены.
        </p>
      ) : (
        <div className="birthdays-list">
          {birthdays.map((user) => {
            const daysLeft = getDaysUntilBirthday(user.birthDate);
            const color = user.departments?.[0]?.department.color;

            return (
              <RowCard
                key={user.id}
                surname={user.surname}
                name={user.name}
                patronymic={user.patronymic}
                photoUrl={user.activist?.photoUrl}
                color={color}
              >
                <div className="birthdays-list__details">
                  <time
                    className="birthdays-list__date"
                    dateTime={user.birthDate}
                  >
                    {formatBirthday(user.birthDate)}
                  </time>

                  <span
                    className={
                      'birthdays-list__days' +
                      (daysLeft === 0
                        ? ' is-today'
                        : daysLeft <= 7
                          ? ' is-soon'
                          : '')
                    }
                  >
                    {formatDaysLeft(daysLeft)}
                  </span>
                </div>
              </RowCard>
            );
          })}
        </div>
      )}
    </section>
  );
}