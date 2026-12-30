import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.js';
import { LogInIcon } from './LogInIcon';
import { LogOutIcon } from './LogOutIcon';
import './Sidebar.css';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onLinkClick: () => void;
  onLogout: () => void;
}

export function Sidebar({ isOpen, onClose, onLinkClick, onLogout }: SidebarProps) {
  const { user } = useAuth();
  const navigate = useNavigate();

  return (
    <>
      <div
        className={`sidebar-overlay ${isOpen ? 'is-open' : ''}`}
        onClick={onClose}
      />

      <aside className={`sidebar ${isOpen ? 'is-open' : ''}`}>
        <div className="sidebar__header">
          <h2>Меню</h2>

          <button onClick={onClose} className="sidebar__close" aria-label="Закрыть меню">
            ✕
          </button>
        </div>

        <nav className="sidebar__nav">
          <Link to="/" className="sidebar__link" onClick={onLinkClick}>На главную</Link>
          <Link to="/apply" className="sidebar__link" onClick={onLinkClick}>Подать заявку</Link>
          <Link to="/applications" className="sidebar__link" onClick={onLinkClick}>Заявки (Админ)</Link>
          <Link to="/activists" className="sidebar__link" onClick={onLinkClick}>Лента активистов</Link>
          <Link to="/birthdays" className="sidebar__link" onClick={onLinkClick}>Дни рождения</Link>
          <Link to="/events" className="sidebar__link" onClick={onLinkClick}>Мероприятия</Link>
          <Link to="/events/create" className="sidebar__link" onClick={onLinkClick}>Создать мероприятие</Link>
          <Link to="/news" className="sidebar__link" onClick={onLinkClick}>Новости</Link>
          <Link to="/news/manage" className="sidebar__link" onClick={onLinkClick}>Новости / SMM</Link>

          {user && (
            <Link to="/management" className="sidebar__link" onClick={onLinkClick}>
              Панель управления
            </Link>
          )}
        </nav>

        <div className="sidebar__footer">
          {user ? (
            <div className="sidebar__user-info">
              <span className="sidebar__user-name" title={`${user.surname} ${user.name}`}>
                {user.surname} {user.name}
              </span>

              <button
                onClick={onLogout}
                className="sidebar__logout-btn"
                title="Выйти"
                aria-label="Выйти"
              >
                <LogOutIcon />
              </button>
            </div>
          ) : (
            <button
              onClick={() => {
                onLinkClick();
                navigate('/login');
              }}
              className="sidebar__login-btn"
            >
              <LogInIcon />
              Войти
            </button>
          )}
        </div>
      </aside>
    </>
  );
}