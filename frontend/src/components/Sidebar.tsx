import { Link } from 'react-router-dom';
import './Sidebar.css';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  return (
    <>
      {/* Затемнение фона при открытом меню */}
      <div className={`sidebar-overlay ${isOpen ? 'is-open' : ''}`} onClick={onClose} />
      
      {/* Само меню */}
      <aside className={`sidebar ${isOpen ? 'is-open' : ''}`}>
        <div className="sidebar__header">
          <h2>Меню</h2>
          <button onClick={onClose} className="sidebar__close">✕</button>
        </div>

        <nav className="sidebar__nav">
          <Link to="/" className="sidebar__link" onClick={onClose}>
            На главную
          </Link>
          <Link to="/apply" className="sidebar__link" onClick={onClose}>
            Подать заявку
          </Link>
          <Link to="/applications" className="sidebar__link" onClick={onClose}>
            Заявки (Админ)
          </Link>
          <Link to="/activists" className="sidebar__link" onClick={onClose}>
            Лента активистов
          </Link>
        </nav>
      </aside>
    </>
  );
}