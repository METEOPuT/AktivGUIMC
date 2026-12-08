import { useEffect, useState } from 'react';
import { fetchActivists } from '../features/activists/api';
import { ActivistCard } from '../features/activists/ActivistCard';
import type { Activist } from '../features/activists/types';
import './ActivistsPage.css';

export function ActivistsPage() {
  const [activists, setActivists] = useState<Activist[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchActivists()
      .then((data) => setActivists(data))
      .catch((e: Error) => setError(e.message))
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) return <p className="applications-page__status">Загрузка…</p>;

  return (
    <main className="applications-page">
      <header className="applications-page__header">
        <h1>Лента активистов</h1>
        <p>Всего в организации: {activists.length}</p>
      </header>

      {error && <p className="form-error">{error}</p>}

      <div className="applications-grid">
        {activists.map((activist) => (
          <ActivistCard key={activist.id} activist={activist} />
        ))}
      </div>
    </main>
  );
}