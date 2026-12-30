import { CreateEventForm } from '../features/events/CreateEventForm';
import { useAuth } from '../context/AuthContext';
import { Link, Navigate } from 'react-router-dom';
import './EventsPage.css';

export function CreateEventPage() {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;

  return (
    <section className="events-page events-page--builder">
      <Link to="/events" className="management__back">← Все мероприятия</Link>
      <header className="management__header">
        <h1>Новое мероприятие</h1>
      </header>
      <CreateEventForm />
    </section>
  );
}
