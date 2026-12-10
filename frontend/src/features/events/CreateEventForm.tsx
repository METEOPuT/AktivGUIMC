import { useState, useEffect, type FormEvent } from 'react';
import { fetchApi } from '../../api/fetchApi';
import { useNavigate } from 'react-router-dom';
import './CreateEventForm.css';

interface EventType {
  id: string;
  name: string;
}

export function CreateEventForm() {
  const navigate = useNavigate();
  const [types, setTypes] = useState<EventType[]>([]);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    // Загружаем типы мероприятий
    fetchApi('/events/types')
      .then(res => res.json())
      .then(data => setTypes(data))
      .catch(() => setError('Не удалось загрузить типы мероприятий'));
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    const formData = new FormData(e.currentTarget);
    const data = {
      title: formData.get('title'),
      description: formData.get('description'),
      location: formData.get('location'),
      points: Number(formData.get('points')),
      typeId: formData.get('typeId'),
      startsAt: new Date(String(formData.get('startsAt'))).toISOString(),
      endsAt: new Date(String(formData.get('endsAt'))).toISOString(),
    };

    try {
      const response = await fetchApi('/events', {
        method: 'POST',
        body: JSON.stringify(data),
      });

      if (!response.ok) throw new Error('Ошибка при создании');
      
      navigate('/events'); // Возвращаемся к списку
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form className="create-event-form" onSubmit={handleSubmit}>
      <h2>Создать мероприятие</h2>
      
      <label>
        Название *
        <input name="title" required placeholder="Например: Выезд на природу" />
      </label>

      <label>
        Тип *
        <select name="typeId" required>
          <option value="">Выберите тип</option>
          {types.map(t => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
      </label>

      <label>
        Баллы *
        <input name="points" type="number" required defaultValue={100} />
      </label>

      <label>
        Место
        <input name="location" placeholder="Где будет проходить?" />
      </label>

      <div className="form-row">
        <label>
          Начало *
          <input name="startsAt" type="datetime-local" required />
        </label>
        <label>
          Конец *
          <input name="endsAt" type="datetime-local" required />
        </label>
      </div>

      <label>
        Описание
        <textarea name="description" rows={3} placeholder="Подробности..." />
      </label>

      {error && <p className="form-error">{error}</p>}

      <button type="submit" className="apply-submit" disabled={isLoading}>
        {isLoading ? 'Создание...' : 'Создать'}
      </button>
    </form>
  );
}