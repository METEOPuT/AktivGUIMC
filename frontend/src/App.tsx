import { Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { GuestMainPage } from './pages/GuestMainPage';
import { ActivistMainPage } from './pages/ActivistMainPage';
import { ApplyPage } from './pages/ApplyPage';
import { ApplicationsPage } from './pages/ApplicationsPage';
import { ActivistsPage } from './pages/ActivistsPage';
import { LoginPage } from './pages/LoginPage';
import { BirthdaysPage } from './pages/BirthdaysPage';
import { EventsPage } from './pages/EventsPage';
import { CreateEventPage } from './pages/CreateEventPage';
import { EventWorkspacePage } from './pages/EventWorkspacePage';
import { NewsManagementPage } from './pages/NewsManagementPage';
import { NewsPage } from './pages/NewsPage';
import { NewsDetailPage } from './pages/NewsDetailPage';

function App() {
  const { isAuthenticated } = useAuth();

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route
          path="/"
          element={
            isAuthenticated ? <ActivistMainPage /> : <GuestMainPage />
          }
        />
        <Route path="/apply" element={<ApplyPage />} />
        <Route path="/applications" element={<ApplicationsPage />} />
        <Route path="/activists" element={<ActivistsPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/birthdays" element={<BirthdaysPage />} />
        <Route path="/events" element={<EventsPage />} />
        <Route path="/events/create" element={<CreateEventPage />} />
        <Route
          path="/events/:eventId/workspace"
          element={<EventWorkspacePage />}
        />
        <Route path="/news/manage" element={<NewsManagementPage />} />
        <Route path="/news" element={<NewsPage />} />
        <Route path="/news/:newsId" element={<NewsDetailPage />} />
      </Route>
    </Routes>
  );
}

export default App;