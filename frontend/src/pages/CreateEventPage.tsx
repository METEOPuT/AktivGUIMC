import { CreateEventForm } from '../features/events/CreateEventForm';
import { useAuth } from '../context/AuthContext';
import { Navigate } from 'react-router-dom';

export function CreateEventPage() {
  const { isAuthenticated } = useAuth();

  // Защита: только авторизованные могут создавать
  if (!isAuthenticated) return <Navigate to="/login" replace />;

  return (
    <main className="applications-page">
      <header className="applications-page__header">
        <h1>Новое мероприятие</h1>
      </header>
      <CreateEventForm />
    </main>
  );
}