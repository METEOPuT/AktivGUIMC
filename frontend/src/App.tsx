import { Route, Routes } from 'react-router-dom';
import { ApplyPage } from './pages/ApplyPage';
import { DevMenuPage } from './pages/DevMenuPage';
import { ApplicationsPage } from './pages/ApplicationsPage';

function App() {
  return (
    <Routes>
      <Route path="/" element={<DevMenuPage />} />
      <Route path="/apply" element={<ApplyPage />} />
      <Route path="/applications" element={<ApplicationsPage />} />
    </Routes>
  );
}

export default App;