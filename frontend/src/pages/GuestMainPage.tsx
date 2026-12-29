import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownIcon } from '../components/ArrowDownIcon';
import mainLogo from '../assets/main_logo.svg';
import mainImage from '../assets/main.jpg';
import historyImage from '../assets/main_history.jpg';
import { GuestTimeline } from '../components/GuestTimeline';
import { GuestNews } from '../components/GuestNews';
import './GuestMainPage.css';

function scrollBehavior(): ScrollBehavior {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
}

export function GuestMainPage() {
  const cover = useRef<HTMLElement>(null);
  const footer = useRef<HTMLElement>(null);

  useEffect(() => {
    const header = cover.current;
    const contacts = footer.current;
    if (!header || !contacts) return;
    const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const originalColor = theme?.content;
    const root = document.documentElement;
    const originalBackground = root.style.backgroundColor;
    let frame = 0;
    let currentColor = '';
    const update = () => {
      frame = 0;
      const progress = Math.min(1, Math.max(0, window.scrollY / header.offsetHeight));
      header.style.setProperty('--cover-scale', String(1.18 - progress * 0.18));
      let color = '#ffffff';
      if (progress < 0.5) color = '#3b3e45';
      else if (contacts.getBoundingClientRect().top < window.innerHeight) color = '#e0edfc';
      if (color === currentColor) return;
      currentColor = color;
      if (theme) theme.content = color;
      root.style.backgroundColor = color;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (theme && originalColor !== undefined) theme.content = originalColor;
      root.style.backgroundColor = originalBackground;
    };
  }, []);

  return (
    <div className="guest-page">
      <header id="top" ref={cover}>
        <img className="cover" src={mainImage} alt="Студенты ГУИМЦ на сцене" fetchPriority="high" />
        <div className="brand"><img src={mainLogo} alt="Актив ГУИМЦ" /></div>
        <div className="headline">
          <h1>Делаем студенчество ярче</h1>
          <p>Выезды, медиа, дизайн и люди, с которыми хочется двигаться вперёд</p>
        </div>
        <button type="button" className="down" aria-label="Перейти к разделу «О нас»"
          onClick={() => document.getElementById('about')?.scrollIntoView({ behavior: scrollBehavior() })}>
          <ArrowDownIcon size={48} strokeWidth={2} />
        </button>
      </header>
      <section id="about" className="wrap">
        <h2>О нас</h2>
        <div className="team">
          <img src={historyImage} alt="Первая встреча Актива ГУИМЦ" width="1280" height="1070" />
        </div>
        <div className="intro">
          <p><strong>26 декабря 2023 года</strong> прошла первая встреча Актива ГУИМЦ.</p>
          <p>С неё и началась история нашей команды.</p>
          <p>Тогда мы просто собрались, чтобы познакомиться, пообщаться и обсудить, что нам хотелось бы делать вместе. Со временем из этих встреч выросли выезды для первокурсников, тематические вечера и другие студенческие инициативы.</p>
          <p>Сегодня мы продолжаем придумывать и делать то, ради чего однажды собрались — создавать больше поводов встретиться, познакомиться и сделать что-то вместе.</p>
        </div>
      </section>
      <GuestTimeline />
      <GuestNews />
      <section id="join">
        <h2>Хочешь стать частью команды?</h2>
        <p>Присоединяйся к Активу ГУИМЦ! Вместе мы придумываем мероприятия, организуем выезды и делаем студенческую жизнь интереснее.</p>
        <p>Заполни заявку, и мы свяжемся с тобой после её рассмотрения.</p>
        <Link className="pill" to="/apply">Подать заявку</Link>
      </section>
      <footer ref={footer} id="contacts" className="wrap">
        <div>
          <h2>Контакты</h2>
          <p>Руководитель Актива<br />Михайлов Даниил Алексеевич</p>
          <a href="tel:+79185245123">+7-918-524-51-23</a>
          <a href="https://t.me/l8daniel8l">TG: @l8daniel8l</a>
        </div>
        <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: scrollBehavior() })}>
          <img src={mainLogo} alt="Вернуться наверх" />
        </button>
      </footer>
    </div>
  );
}
