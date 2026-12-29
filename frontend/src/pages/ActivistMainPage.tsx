import { useAuth } from '../context/AuthContext';
import { ArrowDownIcon } from '../components/ArrowDownIcon';
import mainLogo from '../assets/main_logo.svg';
import './ActivistMainPage.css';

export function ActivistMainPage() {
  const { user } = useAuth();
  const scrollToWorkspace = () => {
    document.querySelector('.activist-home__rating')?.scrollIntoView({ behavior: 'smooth' });
  };

  if (!user) return null;

  return (
    <main className="activist-home">
      <section className="activist-home__hero">
        <div className="activist-home__logo">
          <img src={mainLogo} alt="Логотип Актива" />
        </div>

        <div className="activist-home__greeting">
          <div className="activist-home__welcome">
            <p>Рады видеть тебя в системе Актива</p>
            <h1>Привет, {user.name}!</h1>
          </div>

          <div
            className="activist-home__avatar"
            role="img"
            aria-label="Место для фотографии профиля"
          />
        </div>
        <div className="main-page__scroll-down" onClick={scrollToWorkspace}>
          <ArrowDownIcon size={64} strokeWidth={2} />
        </div>
      </section>

      <section className="activist-home__rating">
        <h2>Рейтинг</h2>

        <div className="activist-home__rating-grid">
          <article className="activist-home__rating-card activist-home__points">
            <span className="activist-home__eyebrow">ВАШИ БАЛЛЫ</span>
            <strong>0</strong>
            <span className="activist-home__muted">
              Баллы за участие в жизни Актива
            </span>
          </article>

          <article className="activist-home__rating-card activist-home__place">
            <span className="activist-home__eyebrow">МЕСТО В РЕЙТИНГЕ</span>
            <div className="activist-home__circles" aria-label="Ваш рейтинг">
              <span className="activist-home__circle activist-home__circle--first">
                1
              </span>
              <span className="activist-home__circle activist-home__circle--second">
                2
              </span>
              <span className="activist-home__circle activist-home__circle--third">
                3
              </span>
            </div>
            <p>Ваше место — N</p>
          </article>
        </div>
      </section>

      <section className="activist-home__work">
        <div>
          <span className="activist-home__eyebrow">ВАШ АКТИВ</span>
          <h2>Работа</h2>
          <p>Здесь будет панель работы</p>
        </div>
      </section>

      <footer className="activist-home__footer">
        <img
          src={mainLogo}
          alt="Логотип Актива"
          className="activist-home__footer-logo"
        />

        <div className="activist-home__footer-content">
          <p>Актив ГУИМЦ</p>
          <div className="activist-home__footer-links">
            <a href="#">Telegram</a>
            <a href="#">VK</a>
          </div>
        </div>
      </footer>
    </main>
  );
}