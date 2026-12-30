import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';

import { Layout } from './components/Layout';

import { GuestMainPage } from './pages/GuestMainPage';
import { ActivistMainPage } from './pages/ActivistMainPage';
import { ApplyPage } from './pages/ApplyPage';
import { ActivistsPage } from './pages/ActivistsPage';
import { LoginPage } from './pages/LoginPage';
import { BirthdaysPage } from './pages/BirthdaysPage';
import { EventsPage } from './pages/EventsPage';
import { CreateEventPage } from './pages/CreateEventPage';
import { EventWorkspacePage } from './pages/EventWorkspacePage';
import { NewsManagementPage } from './pages/NewsManagementPage';
import { NewsPage } from './pages/NewsPage';
import { NewsDetailPage } from './pages/NewsDetailPage';
import { ManagementPage } from './pages/ManagementPage';

function App() {
  const { isAuthenticated } = useAuth();

  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Главная страница */}
        <Route
          path="/"
          element={isAuthenticated ? <ActivistMainPage /> : <GuestMainPage />}
        />

        {/* Пользователи и активисты */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/apply" element={<ApplyPage />} />
        <Route
          path="/applications"
          element={<Navigate to="/management/applications" replace />}
        />
        <Route path="/activists" element={<ActivistsPage />} />
        <Route path="/birthdays" element={<BirthdaysPage />} />

        {/* Мероприятия */}
        <Route path="/events" element={<EventsPage />} />
        <Route path="/events/create" element={<CreateEventPage />} />
        <Route path="/events/:eventId/workspace" element={isAuthenticated ? <EventWorkspacePage /> : <Navigate to="/login" replace />} />

        {/* Новости */}
        <Route path="/news" element={<NewsPage />} />
        <Route path="/news/manage" element={<NewsManagementPage />} />
        <Route path="/news/:newsId" element={<NewsDetailPage />} />

        {/* Панель управления */}
        <Route
          path="/management/*"
          element={isAuthenticated ? <ManagementPage /> : <Navigate to="/login" replace />}
        />
      </Route>
    </Routes>
  );
}

export default App;