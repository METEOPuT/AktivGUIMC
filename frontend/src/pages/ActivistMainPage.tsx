import { useAuth } from '../context/AuthContext';
import './ActivistMainPage.css';

export function ActivistMainPage() {
  const { user } = useAuth();

  if (!user) return null;

  return (
    <main className="activist-main">
      <header className="activist-main__header">
        <div className="activist-main__welcome">
          <h1>Привет, {user.name}!</h1>
          <p>Рады видеть тебя в системе Актива.</p>
        </div>
      </header>

      <div className="activist-main__grid">
        {/* Карточка профиля */}
        <section className="activist-main__card profile-card">
          <div className="profile-card__avatar-placeholder">
            {user.surname[0]}{user.name[0]}
          </div>
          <div className="profile-card__info">
            <h2>{user.surname} {user.name} {user.patronymic}</h2>
            <p className="profile-card__role">Активист</p>
          </div>
          <div className="profile-card__stats">
            <div className="stat">
              <span className="stat__label">Рейтинг</span>
              <span className="stat__value">0</span> {/* Позже подтянем из базы */}
            </div>
          </div>
        </section>

        {/* Блок ближайших мероприятий */}
        <section className="activist-main__card events-card">
          <h2>Ближайшие мероприятия</h2>
          <p className="empty-state">У вас пока нет запланированных мероприятий.</p>
          {/* Здесь позже будет список мероприятий, где участвует активист */}
        </section>

        {/* Блок задач (на будущее) */}
        <section className="activist-main__card tasks-card">
          <h2>Мои задачи</h2>
          <p className="empty-state">Нет активных задач.</p>
        </section>
      </div>
    </main>
  );
}