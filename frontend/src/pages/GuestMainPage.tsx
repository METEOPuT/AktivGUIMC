import { Link } from 'react-router-dom';
import { ArrowDownIcon } from '../components/ArrowDownIcon';
import mainLogo from '../assets/main_logo.svg';
import mainImage from '../assets/main.jpg';
import historyImage from '../assets/main_history.jpg';
import './GuestMainPage.css';

export function GuestMainPage() {
  const scrollToHistory = () => {
    document.querySelector('.main-page__section-history')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <main className="main-page" style={{ backgroundImage: `url(${mainImage})` }}>
      <div className="main-page__top-logo">
        <img src={mainLogo} alt="Логотип Актива" />
      </div>

      {/* 1. Приветственная секция */}
      <section className="main-page__hero">
        <h1 className="main-page__title">Делаем студенчество ярче</h1>
        <p className="main-page__subtitle">Выезды, медиа, дизайн и люди, с которыми хочется двигаться вперёд</p>
        
        <div className="main-page__scroll-down" onClick={scrollToHistory}>
          <ArrowDownIcon size={64} strokeWidth={2} />
        </div>
      </section>

      {/* 2. История Актива */}
      <section className="main-page__section-history">
        <div className="main-page__history-inner">
          <div className="main-page__history-text">
            <h2>История Актива</h2>
            <p>
              26 декабря 2023 года прошла первая встреча Актива ГУИМЦ. С нее и началась история нашей команды. Тогда мы просто собрались, чтобы познакомиться, пообщаться и обсудить, что нам хотелось бы делать вместе.
              Со временем из этих встреч выросли выезды для первокурсников, тематические вечера и другие студенческие инициативы. Сегодня мы продолжаем придумывать и делать то, ради чего однажды собрались — создавать больше поводов встретиться, познакомиться и сделать что-то вместе.
            </p>
          </div>
          <div className="main-page__history-image">
            <img src={historyImage} alt="История Актива" />
          </div>
        </div>
      </section>

      {/* 3. Новости */}
      <section className="main-page__content">
        <p>Здесь скоро появится новостная лента...</p>
      </section>

      {/* 4. заявка */}
      <section className="main-page__join">
        <div className="main-page__join-content">
          <h2>Хочешь стать частью Актива?</h2>
          <p>
            Присоединяйся к Активу ГУИМЦ! 
            Вместе мы придумываем мероприятия, организуем выезды и делаем студенческую жизнь интереснее. 
            <br />
            <br />
            Заполни заявку, и мы свяжемся с тобой после ее рассмотрения.
          </p>
          <Link to="/apply" className="main-page__join-btn">
            Подать заявку
          </Link>
        </div>
      </section>

      {/* 5. Футер */}
      <footer className="main-page__footer">
        {/* Логотип (привязан к правому нижнему углу в CSS) */}
        <img src={mainLogo} alt="Логотип" className="main-page__footer-logo" />
        
        {/* Текстовый блок (привязан к левому краю) */}
        <div className="main-page__footer-content">
          <p>Актив ГУИМЦ</p>
          <div className="main-page__footer-links">
            <a href="#">Telegram</a>
            <a href="#">VK</a>
          </div>
        </div>
      </footer>
    </main>
  );
}