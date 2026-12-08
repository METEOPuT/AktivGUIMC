import { Link } from 'react-router-dom';
import './DevMenuPage.css';

export function DevMenuPage() {
  return (
    <main className="dev-menu-page">
      <div className="dev-menu-card">
        <h1>Навигация (Dev)</h1>
        <p>Временное меню для проверки страниц</p>
        
        <nav className="dev-menu-links">
          <Link to="/apply" className="dev-menu-button">
            Подать заявку (Гость)
          </Link>
          <Link to="/applications" className="dev-menu-button">
            Заявки (Админ)
          </Link>
        </nav>
      </div>
    </main>
  );
}