import { useEffect, useState, type DragEvent } from 'react';
import { fetchPendingApplications, processApplications } from '../features/applications/api';
import { ApplicationCard } from '../features/applications/ApplicationCard';
import type { PendingApplication } from '../features/applications/types';
import './ApplicationsPage.css';

export function ApplicationsPage() {
  // Исходный список из БД
  const [pending, setPending] = useState<PendingApplication[]>([]);
  // Карточки в зеленой зоне
  const [approved, setApproved] = useState<PendingApplication[]>([]);
  // Карточки в красной зоне
  const [rejected, setRejected] = useState<PendingApplication[]>([]);
  
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchPendingApplications()
      .then((data) => setPending(data))
      .catch((e: Error) => setError(e.message))
      .finally(() => setIsLoading(false));
  }, []);

  // --- Drag & Drop логика ---
  const handleDragStart = (e: DragEvent, id: string, source: 'pending' | 'approved' | 'rejected') => {
    e.dataTransfer.setData('id', id);
    e.dataTransfer.setData('source', source);
  };

  const handleDrop = (e: DragEvent, targetZone: 'approved' | 'rejected' | 'pending') => {
    e.preventDefault();
    const id = e.dataTransfer.getData('id');
    const source = e.dataTransfer.getData('source') as 'pending' | 'approved' | 'rejected';

    if (!id || source === targetZone) return;

    // Находим карточку в исходном массиве
    let item: PendingApplication | undefined;
    if (source === 'pending') item = pending.find(x => x.id === id);
    if (source === 'approved') item = approved.find(x => x.id === id);
    if (source === 'rejected') item = rejected.find(x => x.id === id);

    if (!item) return;

    // Удаляем из исходного массива
    if (source === 'pending') setPending(prev => prev.filter(x => x.id !== id));
    if (source === 'approved') setApproved(prev => prev.filter(x => x.id !== id));
    if (source === 'rejected') setRejected(prev => prev.filter(x => x.id !== id));

    // Добавляем в целевой массив
    if (targetZone === 'pending') setPending(prev => [...prev, item!]);
    if (targetZone === 'approved') setApproved(prev => [...prev, item!]);
    if (targetZone === 'rejected') setRejected(prev => [...prev, item!]);
  };

  const allowDrop = (e: DragEvent) => e.preventDefault();

  // --- Сохранение ---
  const handleSave = async () => {
    if (!approved.length && !rejected.length) return;
    
    setIsSaving(true);
    setError('');

    try {
      await processApplications(
        approved.map(a => a.id),
        rejected.map(r => r.id)
      );
      // Очищаем зоны после успеха
      setApproved([]);
      setRejected([]);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Произошла неизвестная ошибка');
      }
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) return <p className="applications-page__status">Загрузка…</p>;

  return (
    <main className="applications-page">
      <header className="applications-page__header">
        <h1>Заявки на вступление</h1>
        <p>Перетащите карточки в нужную зону и нажмите «Завершить»</p>
      </header>

      {error && <p className="form-error">{error}</p>}

      {/* Исходный список (Нераспределенные) */}
      <div className="swimlane swimlane--default" onDragOver={allowDrop} onDrop={(e) => handleDrop(e, 'pending')}>
        <h2 className="swimlane__title">Входящие ({pending.length})</h2>
        <div className="applications-grid">
          {pending.map(app => (
            <div key={app.id} draggable onDragStart={(e) => handleDragStart(e, app.id, 'pending')}>
              <ApplicationCard application={app} />
            </div>
          ))}
        </div>
      </div>

      {/* Две зоны (Зеленая и Красная) */}
      <div className="swimlanes-container">
        <div 
          className="swimlane swimlane--approve" 
          onDragOver={allowDrop} 
          onDrop={(e) => handleDrop(e, 'approved')}
        >
          <h2 className="swimlane__title">Одобренные ({approved.length})</h2>
          <div className="applications-grid">
            {approved.map(app => (
              <div key={app.id} draggable onDragStart={(e) => handleDragStart(e, app.id, 'approved')}>
                <ApplicationCard application={app} />
              </div>
            ))}
          </div>
        </div>

        <div 
          className="swimlane swimlane--reject" 
          onDragOver={allowDrop} 
          onDrop={(e) => handleDrop(e, 'rejected')}
        >
          <h2 className="swimlane__title">Отклоненные ({rejected.length})</h2>
          <div className="applications-grid">
            {rejected.map(app => (
              <div key={app.id} draggable onDragStart={(e) => handleDragStart(e, app.id, 'rejected')}>
                <ApplicationCard application={app} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Кнопка завершения */}
      <div className="applications-page__footer">
        <button 
          className="apply-submit" // Используем твой класс кнопки
          onClick={handleSave}
          disabled={isSaving || (!approved.length && !rejected.length)}
        >
          {isSaving ? 'Сохранение...' : 'Завершить обработку'}
        </button>
      </div>
    </main>
  );
}