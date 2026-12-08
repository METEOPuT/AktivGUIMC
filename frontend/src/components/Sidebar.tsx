import { Link } from 'react-router-dom';
import './Sidebar.css';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onLinkClick: () => void; // <-- Добавили
}

export function Sidebar({ isOpen, onClose, onLinkClick }: SidebarProps) {
  return (
    <>
      <div className={`sidebar-overlay ${isOpen ? 'is-open' : ''}`} onClick={onClose} />
      
      <aside className={`sidebar ${isOpen ? 'is-open' : ''}`}>
        <div className="sidebar__header">
          <h2>Меню</h2>
          <button onClick={onClose} className="sidebar__close">✕</button>
        </div>

        <nav className="sidebar__nav">
          {/* Заменили onClick={onClose} на onClick={onLinkClick} */}
          <Link to="/" className="sidebar__link" onClick={onLinkClick}>
            На главную
          </Link>
          <Link to="/apply" className="sidebar__link" onClick={onLinkClick}>
            Подать заявку
          </Link>
          <Link to="/applications" className="sidebar__link" onClick={onLinkClick}>
            Заявки (Админ)
          </Link>
          <Link to="/activists" className="sidebar__link" onClick={onLinkClick}>
            Лента активистов
          </Link>
        </nav>
      </aside>
    </>
  );
}