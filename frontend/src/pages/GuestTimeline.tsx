import { useEffect, useRef, useState } from 'react';

const years = [
  { year: 2023, events: [
    { date: '26 декабря', title: 'Первая встреча', description: 'Знакомство в баре «Аксиом»' },
  ] },
  { year: 2024, events: [
    { date: '7 февраля', title: 'Первое собрание Актива', description: 'Аудитория 219' },
    { date: '29–31 марта', title: 'Первый выезд Актива', description: 'УЦ «Бауманец», Ступино\nЛаборатория и эксперименты' },
    { date: '29 мая', title: 'Первые выборы', description: 'Председатель — Антон Константинов\nЗаместитель — Заира Омарова' },
    { date: '3 сентября', title: 'Видео с посвящения', description: 'Актив снял первый день первокурсников в Бауманке' },
    { date: '13–15 декабря', title: 'Новогодний выезд', description: '«Приключения на фабрике Санты»\nУЦ «Бауманец»' },
    { date: 'Декабрь', title: 'Юбилей ГУИМЦ', description: 'Активисты помогли организовать и провести празднование' },
  ] },
  { year: 2025, events: [
    { date: '18–20 апреля', title: 'Выезд Актива', description: '«Криминальные выходные в Ступино»\nУЦ «Бауманец»' },
    { date: '22 мая', title: 'Смена руководства', description: 'Председатель — Фёдор Домовидов\nЗаместитель — Георгий Магкеев' },
    { date: '1 июля', title: 'Первое интервью с выпускниками', description: 'Показ на выпускном\nПубликация в канале 8 июля' },
    { date: 'Сентябрь – октябрь', title: 'Первая Спартакиада ГУИМЦ', description: 'Соревнования по пяти дисциплинам' },
    { date: '3–5 октября', title: 'Выезд первокурсников', description: '«Выставка достижений наших студентов»\nСтупино' },
  ] },
  { year: 2026, events: [
    { date: '27 февраля – 1 марта', title: 'Выезд активистов', description: 'Ступино' },
    { date: '2–4 октября', title: 'Выезд первокурсников', description: '«Хранители преданий: грань миров»\nСтупино' },
    { date: '2–6 ноября', title: 'Неделя переводчиков', description: 'Пять дней интервью с сурдопереводчиками ГУИМЦ' },
    { date: '19 ноября', title: 'Истории преподавателей', description: 'Видео о студенческих годах преподавателей ГУИМЦ' },
  ] },
];

const duration = 30_000;

export function GuestTimeline() {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(1);
  const [playback, setPlayback] = useState<'idle' | 'playing' | 'paused'>('idle');
  const frame = useRef(0);

  useEffect(() => {
    const element = track.current!;
    const resize = () => {
      const current = element.querySelector<HTMLElement>('[aria-current="true"]');
      if (current) element.scrollLeft = current.offsetLeft;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame.current);
    };
  }, []);

  function updateYear() {
    const element = track.current!;
    const center = element.scrollLeft + element.clientWidth / 2;
    const index = Array.from(element.children).findIndex(child => {
      const slide = child as HTMLElement;
      return center < slide.offsetLeft + slide.offsetWidth;
    });
    if (index >= 0) setActive(index);
  }

  function stop(paused = false) {
    cancelAnimationFrame(frame.current);
    setPlayback(paused ? 'paused' : 'idle');
    if (!paused) track.current?.removeAttribute('data-continuous');
  }

  function move(step: number) {
    const element = track.current!;
    const target = element.children[active + step] as HTMLElement | undefined;
    if (!target) return;
    stop();
    element.scrollTo({
      left: target.offsetLeft,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }

  function togglePlayback() {
    if (playback === 'playing') {
      stop(true);
      return;
    }
    const element = track.current!;
    element.setAttribute('data-continuous', '');
    const distance = element.scrollWidth - element.clientWidth;
    const start = playback === 'paused' ? element.scrollLeft : 0;
    const started = performance.now();
    element.scrollLeft = start;
    setPlayback('playing');
    function advance(now: number) {
      const position = start + (now - started) * distance / duration;
      element.scrollLeft = Math.min(position, distance);
      if (position >= distance) stop();
      else frame.current = requestAnimationFrame(advance);
    }
    frame.current = requestAnimationFrame(advance);
  }

  return (
    <section className="history" id="history">
      <h2>История Актива ГУИМЦ</h2>
      <nav aria-label="Выбор года">
        <button type="button" aria-label="Предыдущий год" disabled={active === 0} onClick={() => move(-1)}>
          <span className="arrow" />
        </button>
        <h2 className="year" aria-live="polite">{years[active].year}</h2>
        <button type="button" aria-label="Следующий год" disabled={active === years.length - 1} onClick={() => move(1)}>
          <span className="arrow" />
        </button>
      </nav>
      <button type="button" className="autoplay" onClick={togglePlayback} data-playing={playback === 'playing' || undefined}>
        {playback === 'playing' ? 'Пауза' : playback === 'paused' ? 'Продолжить' : 'Автопоказ'}
      </button>
      <div className="timeline" ref={track} onScroll={updateYear}
        onPointerDown={() => stop()} onWheel={event => { if (event.deltaX) stop(); }}
        onKeyDown={event => {
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            move(event.key === 'ArrowLeft' ? -1 : 1);
          }
        }} tabIndex={0} aria-label="События по годам">
        {years.map(({ year, events }, index) => (
          <section aria-label={String(year)} aria-current={index === active} key={year}>
            {events.map(event => (
              <article key={event.title}>
                <time>{event.date}</time>
                <h3>{event.title}</h3>
                <p>{event.description}</p>
              </article>
            ))}
          </section>
        ))}
      </div>
    </section>
  );
}
