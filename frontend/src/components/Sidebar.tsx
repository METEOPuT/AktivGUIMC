import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.js';
import { LogInIcon } from './LogInIcon';
import { LogOutIcon } from './LogOutIcon';
import './Sidebar.css';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onLinkClick: () => void;
}

export function Sidebar({ isOpen, onClose, onLinkClick }: SidebarProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    onClose();
    navigate('/');
  };

  return (
    <>
      <div className={`sidebar-overlay ${isOpen ? 'is-open' : ''}`} onClick={onClose} />
      
      <aside className={`sidebar ${isOpen ? 'is-open' : ''}`}>
        <div className="sidebar__header">
          <h2>Меню</h2>
          <button onClick={onClose} className="sidebar__close">✕</button>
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
        </nav>

        {/* --- БЛОК С АВТОРИЗАЦИЕЙ --- */}
        <div className="sidebar__footer">
          {user ? (
            <div className="sidebar__user-info">
              <span className="sidebar__user-name" title={`${user.surname} ${user.name}`}>
                {user.surname} {user.name}
              </span>
              <button 
                onClick={handleLogout} 
                className="sidebar__logout-btn"
                title="Выйти"
                aria-label="Выйти"
              >
                <LogOutIcon />
              </button>
            </div>
          ) : (
            <button 
              onClick={() => { onLinkClick(); navigate('/login'); }} 
              className="sidebar__login-btn"
            >
              <LogInIcon />
              Войти
            </button>
          )}
        </div>
        {/* ---------------------------------- */}
      </aside>
    </>
  );
}