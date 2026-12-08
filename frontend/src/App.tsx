import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { MainPage } from './pages/MainPage';
import { ApplyPage } from './pages/ApplyPage';
import { ApplicationsPage } from './pages/ApplicationsPage';
import { ActivistsPage } from './pages/ActivistsPage';
import { LoginPage } from './pages/LoginPage';

function App() {
  return (
    <Routes>
      {/* Оборачиваем все страницы в Layout */}
      <Route element={<Layout />}>
        <Route path="/" element={<MainPage />} />
        <Route path="/apply" element={<ApplyPage />} />
        <Route path="/applications" element={<ApplicationsPage />} />
        <Route path="/activists" element={<ActivistsPage />} />
        <Route path="/login" element={<LoginPage />} />
      </Route>
    </Routes>
  );
}

export default App;