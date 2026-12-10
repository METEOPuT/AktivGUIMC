import { ArrowDownIcon } from '../components/ArrowDownIcon';
import mainLogo from '../assets/main_logo.svg';
import './GuestMainPage.css';
import mainImage from '../assets/main.jpg';

export function GuestMainPage() {
  return (
    <main className="main-page" style={{ backgroundImage: `url(${mainImage})` }}>
      {/* Логотип по центру сверху */}
      <div className="main-page__top-logo">
        <img src={mainLogo} alt="Логотип Актива" />
      </div>
      {/* Приветственное окно на весь экран */}
      <section className="main-page__hero">
        <h1 className="main-page__title">Делаем студенчество ярче</h1>
        <p className="main-page__subtitle">Выезды, медиа, дизайн и люди, с которыми хочется двигаться вперёд</p>
        
        {/* Стрелка внизу экрана */}
        <div className="main-page__scroll-down">
          <ArrowDownIcon size={64} strokeWidth={2} />
        </div>
      </section>

      {/* Сюда мы потом добавим новости и другие блоки */}
      <section className="main-page__content">
        <p>Здесь скоро появится новостная лента...</p>
      </section>
    </main>
  );
}