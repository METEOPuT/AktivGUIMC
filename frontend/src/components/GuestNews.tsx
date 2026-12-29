import { useRef, useState, type FormEvent } from 'react';
import historyImage from '../assets/main_history.jpg';
import tripImage from '../assets/trip.png';

const stories = [
  {
    id: 'trip',
    photo: tripImage,
    alt: 'Участники выезда в Ступино',
    date: '2026-10-05',
    title: 'Выезд «Хранители преданий: грань миров»',
    paragraphs: [
      'Со 2 по 4 октября в «Бауманце» прошёл выезд первокурсников ГУИМЦ. Участники погрузились в мир славянской мифологии и отправились на поиски границы между Явью и Навью.',
      'Команды собирали подсказки, проходили испытания и разгадывали головоломки. В финале им удалось восстановить границу между мирами.',
    ],
  },
  {
    id: 'meeting',
    photo: historyImage,
    alt: 'Участники первой встречи',
    date: '2023-12-26',
    title: 'Первая встреча Актива ГУИМЦ',
    paragraphs: [
      'В баре «Аксиом» собрались студенты, которым хотелось вместе устраивать мероприятия для ГУИМЦ. На встрече обсудили идеи для следующего семестра и планы команды.',
      'После зимней сессии участники стали собираться по вторникам в аудитории 219.',
    ],
  },
];

type Story = (typeof stories)[number];

function NewsCard({ story }: { story: Story }) {
  const [liked, setLiked] = useState(false);
  const [showComment, setShowComment] = useState(false);
  const [status, setStatus] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const key = 'aktiv-comment-' + story.id;

  function toggleComment() {
    setShowComment(!showComment);
    if (showComment || !field.current) return;
    try {
      field.current.value = localStorage.getItem(key) ?? field.current.value;
    } catch {
      setStatus('Хранение на устройстве недоступно');
    }
    requestAnimationFrame(() => field.current?.focus());
  }

  function saveComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      localStorage.setItem(key, field.current!.value);
      setStatus('Сохранено в этом браузере');
    } catch {
      setStatus('Не удалось сохранить комментарий');
    }
  }

  async function share() {
    const data = {
      title: story.title,
      text: story.title + '\n' + story.paragraphs[0],
      url: new URL('#' + story.id, window.location.href).href,
    };
    if (navigator.share) {
      try {
        await navigator.share(data);
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    const query = new URLSearchParams({ url: data.url, text: data.text });
    window.open('https://t.me/share/url?' + query, '_blank', 'noopener');
  }

  return (
    <article id={story.id}>
      <button type="button" className="photo" onClick={() => dialog.current?.showModal()}>
        <img src={story.photo} alt={story.alt} loading="lazy" />
      </button>
      <div className="story">
        <time dateTime={story.date}>{story.date.split('-').reverse().join('.')}</time>
        <h3>{story.title}</h3>
        {story.paragraphs.map(text => <p key={text}>{text}</p>)}
        <div className="actions">
          <button type="button" className="like" aria-label="Нравится" aria-pressed={liked} onClick={() => setLiked(!liked)} />
          <button type="button" className="comment" aria-label="Комментарий" aria-expanded={showComment} onClick={toggleComment} />
          <button type="button" className="share" aria-label="Поделиться" onClick={share} />
        </div>
        <form className="comment-form" hidden={!showComment} onSubmit={saveComment}>
          <label>Комментарий для себя
            <textarea ref={field} rows={3} required maxLength={1000} onChange={() => setStatus('')} />
          </label>
          <button type="submit">Сохранить</button>
          <p role="status">{status}</p>
        </form>
      </div>
      <dialog ref={dialog} aria-label="Фотография" onClick={event => {
        if (event.target === dialog.current) dialog.current.close();
      }}>
        <button type="button" className="close" aria-label="Закрыть" onClick={() => dialog.current?.close()}>×</button>
        <img src={story.photo} alt={story.alt} loading="lazy" />
      </dialog>
    </article>
  );
}

export function GuestNews() {
  return (
    <section id="news" className="wrap">
      <h2>Новости</h2>
      {stories.map(story => <NewsCard key={story.id} story={story} />)}
      <a className="pill more" href="https://t.me/aktiv_guimc" target="_blank" rel="noopener">Больше новостей</a>
    </section>
  );
}
