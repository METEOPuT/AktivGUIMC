import { useEffect, useState, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import { fetchPendingApplications, processApplications } from '../features/applications/api';
import { ApplicationCard } from '../features/applications/ApplicationCard';
import type { PendingApplication } from '../features/applications/types';
import './ApplicationsPage.css';

type ApplicationZone = 'pending' | 'approved' | 'rejected';

export function ApplicationsPage() {
  const [pending, setPending] = useState<PendingApplication[]>([]);
  const [approved, setApproved] = useState<PendingApplication[]>([]);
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

  // Перетаскивание заявок

  const handleDragStart = (
    e: DragEvent,
    id: string,
    source: ApplicationZone,
  ) => {
    e.dataTransfer.setData('id', id);
    e.dataTransfer.setData('source', source);
  };

  const handleDrop = (e: DragEvent, targetZone: ApplicationZone) => {
    e.preventDefault();

    const id = e.dataTransfer.getData('id');
    const source = e.dataTransfer.getData('source') as ApplicationZone;

    if (!id || source === targetZone) return;

    let item: PendingApplication | undefined;

    if (source === 'pending') {
      item = pending.find((x) => x.id === id);
    }

    if (source === 'approved') {
      item = approved.find((x) => x.id === id);
    }

    if (source === 'rejected') {
      item = rejected.find((x) => x.id === id);
    }

    if (!item) return;

    if (source === 'pending') {
      setPending((prev) => prev.filter((x) => x.id !== id));
    }

    if (source === 'approved') {
      setApproved((prev) => prev.filter((x) => x.id !== id));
    }

    if (source === 'rejected') {
      setRejected((prev) => prev.filter((x) => x.id !== id));
    }

    if (targetZone === 'pending') {
      setPending((prev) => [...prev, item!]);
    }

    if (targetZone === 'approved') {
      setApproved((prev) => [...prev, item!]);
    }

    if (targetZone === 'rejected') {
      setRejected((prev) => [...prev, item!]);
    }
  };

  const allowDrop = (e: DragEvent) => e.preventDefault();

  // Сохранение результатов

  const handleSave = async () => {
    if (!approved.length && !rejected.length) return;

    setIsSaving(true);
    setError('');

    try {
      await processApplications(
        approved.map((a) => a.id),
        rejected.map((r) => r.id),
      );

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

  return (
    <section className="applications-page">
      <Link to="/management" className="management__back">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M15 18l-6-6 6-6" />
        </svg>
        Панель управления
      </Link>

      <header className="management__header">
        <h1>Заявки на вступление</h1>
        <p>
          Распределите заявки по соответствующим категориям
          и завершите обработку.
        </p>
      </header>

      {error && (
        <div className="management__error" role="alert">
          {error}
        </div>
      )}

      {isLoading ? (
        <p className="management__empty">Загрузка заявок…</p>
      ) : (
        <>
          {/* Входящие заявки */}

          <section
            className="swimlane swimlane--default"
            onDragOver={allowDrop}
            onDrop={(e) => handleDrop(e, 'pending')}
          >
            <div className="swimlane__header">
              <h2 className="swimlane__title">
                Входящие заявки
              </h2>

              <span className="swimlane__count">
                {pending.length}
              </span>
            </div>

            <div className="applications-grid">
              {pending.map((app) => (
                <div
                  key={app.id}
                  className="applications-grid__item"
                  draggable
                  onDragStart={(e) =>
                    handleDragStart(e, app.id, 'pending')
                  }
                >
                  <ApplicationCard application={app} />
                </div>
              ))}
            </div>

            {pending.length === 0 && (
              <div className="swimlane__empty">
                Нет необработанных заявок
              </div>
            )}
          </section>

          <div className="swimlanes-container">
            {/* Одобренные заявки */}

            <section
              className="swimlane swimlane--approve"
              onDragOver={allowDrop}
              onDrop={(e) => handleDrop(e, 'approved')}
            >
              <div className="swimlane__header">
                <h2 className="swimlane__title">
                  Одобренные
                </h2>

                <span className="swimlane__count">
                  {approved.length}
                </span>
              </div>

              <div className="applications-grid">
                {approved.map((app) => (
                  <div
                    key={app.id}
                    className="applications-grid__item"
                    draggable
                    onDragStart={(e) =>
                      handleDragStart(e, app.id, 'approved')
                    }
                  >
                    <ApplicationCard application={app} />
                  </div>
                ))}
              </div>

              {approved.length === 0 && (
                <div className="swimlane__empty">
                  Перетащите сюда заявки для одобрения
                </div>
              )}
            </section>

            {/* Отклонённые заявки */}

            <section
              className="swimlane swimlane--reject"
              onDragOver={allowDrop}
              onDrop={(e) => handleDrop(e, 'rejected')}
            >
              <div className="swimlane__header">
                <h2 className="swimlane__title">
                  Отклонённые
                </h2>

                <span className="swimlane__count">
                  {rejected.length}
                </span>
              </div>

              <div className="applications-grid">
                {rejected.map((app) => (
                  <div
                    key={app.id}
                    className="applications-grid__item"
                    draggable
                    onDragStart={(e) =>
                      handleDragStart(e, app.id, 'rejected')
                    }
                  >
                    <ApplicationCard application={app} />
                  </div>
                ))}
              </div>

              {rejected.length === 0 && (
                <div className="swimlane__empty">
                  Перетащите сюда заявки для отклонения
                </div>
              )}
            </section>
          </div>

          {/* Завершение обработки */}

          <footer className="applications-page__footer">
            <span className="applications-page__summary">
              Выбрано заявок: {approved.length + rejected.length}
            </span>

            <button
              type="button"
              className="management__button"
              onClick={handleSave}
              disabled={
                isSaving ||
                (!approved.length && !rejected.length)
              }
            >
              {isSaving
                ? 'Сохранение…'
                : 'Завершить обработку'}
            </button>
          </footer>
        </>
      )}
    </section>
  );
}