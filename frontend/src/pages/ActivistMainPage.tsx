import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fetchDashboard } from '../features/activists/api';
import type { ActivistDashboard, DashboardMember } from '../features/activists/types';
import { ActivistWork } from '../features/activists/ActivistWork';
import logo from '../assets/activist-logo.png';
import arrow from '../assets/activist-arrow.svg';
import './ActivistMainPage.css';

function Avatar({ person }: { person: Pick<DashboardMember, 'user' | 'photoUrl'> }) {
  const { name, surname } = person.user;
  return (
    <span className="activist-home__avatar">
      {person.photoUrl ? <img src={person.photoUrl} alt={name} /> : (
        <span aria-label={name}>{surname[0]}{name[0]}</span>
      )}
    </span>
  );
}

function ProfileAvatar({ person }: { person: Pick<DashboardMember, 'user' | 'photoUrl'> }) {
  const slot = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = slot.current;
    if (!element) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    function positionAvatar() {
      if (!element) return;
      const rect = element.getBoundingClientRect();
      const startY = rect.top + window.scrollY + rect.height / 2;
      const progress = Math.min(1, Math.max(0, window.scrollY / (startY * 0.85)));
      const travel = reducedMotion.matches ? Number(progress > 0) : progress;
      const remaining = 1 - travel;
      const centerX = rect.left + rect.width / 2;
      element.style.setProperty('--avatar-x', `${centerX - document.documentElement.clientWidth}px`);
      element.style.setProperty('--avatar-y', `${startY}px`);
      element.style.setProperty('--avatar-scale', String(rect.width / 60));
      element.style.setProperty('--avatar-remaining', String(remaining));
    }

    const observer = new ResizeObserver(positionAvatar);
    observer.observe(element);
    window.addEventListener('scroll', positionAvatar, { passive: true });
    window.addEventListener('resize', positionAvatar);
    reducedMotion.addEventListener('change', positionAvatar);
    positionAvatar();
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', positionAvatar);
      window.removeEventListener('resize', positionAvatar);
      reducedMotion.removeEventListener('change', positionAvatar);
    };
  }, []);

  return (
    <div className="activist-home__profile" ref={slot}>
      <Avatar person={person} />
    </div>
  );
}

function Rating({ data, userId }: { data: ActivistDashboard; userId: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [list, setList] = useState<'ranking' | 'awards'>('ranking');
  const index = data.ranking.findIndex(member => member.userId === userId);
  const current = data.ranking[index];
  const neighbors = [index + 1, index, index - 1].filter(i => data.ranking[i]);

  function openList(kind: typeof list) {
    setList(kind);
    dialog.current?.showModal();
  }

  const awards = data.awards.map(award => (
    <li key={award.id}>
      <span>{award.points > 0 ? "+" : ""}{award.points} за «{award.title}»</span>
      <time dateTime={award.date}>{new Date(award.date).toLocaleDateString('ru-RU')}</time>
    </li>
  ));

  return (
    <section className="activist-home__rating" id="rating">
      <h2>Рейтинг</h2>
      <div className="activist-home__rating-grid">
        <div>
          <h3>Ваши баллы: {current?.rating ?? '—'}</h3>
          <p>Динамика за месяц: нет данных</p>
          <p>Начисления и штрафы:</p>
          <div className="activist-home__awards">
            {awards.length ? <ul>{awards.slice(0, 3)}</ul> : <p>Начислений и штрафов пока нет</p>}
            <button className="activist-home__pill" onClick={() => openList('awards')}>
              Начисления и штрафы
            </button>
          </div>
        </div>
        <div className="activist-home__place">
          <p>Ваше место:</p>
          {current ? (
            <>
              <div className="activist-home__neighbors">
                {neighbors.map(i => (
                  <div key={data.ranking[i].userId} className={i === index ? 'current' : ''}>
                    <Avatar person={data.ranking[i]} />
                    <span>{data.ranking[i].user.name}</span>
                    {i !== index && <span>{i + 1}-е</span>}
                  </div>
                ))}
              </div>
              <h3>{index + 1}-е место</h3>
            </>
          ) : <p>Пока нет места в рейтинге</p>}
          <button className="activist-home__pill" onClick={() => openList('ranking')}>
            Весь список
          </button>
        </div>
      </div>
      <dialog ref={dialog} aria-label={list === 'ranking' ? 'Рейтинг' : 'Начисления и штрафы'}>
        <h2>{list === 'ranking' ? 'Рейтинг' : 'Начисления и штрафы'}</h2>
        {list === 'ranking' ? (
          <ol>
            {data.ranking.map((member, i) => (
              <li key={member.userId} aria-current={member.userId === userId}>
                <span>{i + 1}. {member.user.name} {member.user.surname}</span>
                <span>{member.rating}</span>
              </li>
            ))}
          </ol>
        ) : awards.length ? <ul>{awards}</ul> : <p>Начислений и штрафов пока нет</p>}
        <button className="activist-home__pill" onClick={() => dialog.current?.close()}>Закрыть</button>
      </dialog>
    </section>
  );
}

export function ActivistMainPage() {
  const { user } = useAuth();
  const { state } = useLocation();
  const navigate = useNavigate();
  const showIntro = state?.loginIntro === true;
  const [data, setData] = useState<ActivistDashboard>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchDashboard(controller.signal).then(setData).catch((err: Error) => {
      if (!controller.signal.aborted) setError(err.message);
    });
    return () => controller.abort();
  }, [user?.id, attempt]);

  if (!user) return null;
  const member = data?.ranking.find(person => person.userId === user.id);
  const profile = member ?? { user, photoUrl: null };
  const roles = data?.departments.map(({ name, roles }) =>
    [name, ...roles].join(' • ')
  ).join(' / ');

  return (
    <div className="activist-home">
      {showIntro && (
        <div
          className="activist-home__intro"
          aria-hidden="true"
          onAnimationEnd={event => {
            if (event.target === event.currentTarget) navigate('/', { replace: true, state: null });
          }}
        >
        </div>
      )}
      <header className="activist-home__hero">
        <span className="activist-home__logo"><img src={logo} alt="Актив ГУИМЦ" /></span>
        <div className="activist-home__greeting" data-department={data?.departments[0]?.name.trim().toLowerCase()}>
          <div>
            <h1>Привет, {user.name}!</h1>
            {roles && <p>{roles}</p>}
          </div>
          <ProfileAvatar person={profile} />
        </div>
        <button className="activist-home__down" aria-label="Перейти к рейтингу" onClick={() =>
          document.getElementById('rating')?.scrollIntoView({ behavior: 'smooth' })
        }>
          <img src={arrow} alt="" />
        </button>
      </header>

      {data ? (
        <>
          <Rating data={data} userId={user.id} />
          <ActivistWork events={data.events} />
        </>
      ) : (
        <section id="rating" role="status">
          <p>{error || 'Загрузка данных активиста…'}</p>
          {error && <button className="activist-home__pill" onClick={() => {
            setError('');
            setAttempt(attempt + 1);
          }}>Повторить</button>}
        </section>
      )}

      <footer className="activist-home__footer">
        <div>
          <h2>Контакты</h2>
          <p>Руководитель Актива<br />Михайлов Даниил Алексеевич</p>
          <a href="tel:+79185245123">+7-918-524-51-23</a>
          <a href="https://t.me/l8daniel8l">TG: @l8daniel8l</a>
        </div>
        <span className="activist-home__logo"><img src={logo} alt="Актив ГУИМЦ" /></span>
      </footer>
    </div>
  );
}
