import { useState, useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { HamburgerIcon } from './HamburgerIcon';
import { useAuth } from '../context/AuthContext'; // <-- Добавляем хук
import './Layout.css';

export function Layout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);
  const { isAuthenticated, logout } = useAuth(); // <-- Берем статус авторизации

  // Определяем, находимся ли мы на гостевой главной
  const isGuestMainPage = location.pathname === '/' && !isAuthenticated;

  useEffect(() => {
    setIsSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handlePopState = () => setIsSidebarOpen(false);
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Эффект для скролла (работает только на гостевой главной)
  useEffect(() => {
    if (!isGuestMainPage) {
      setIsScrolled(false); // Сбрасываем скролл на других страницах
      return;
    }

    const handleScroll = () => {
      if (window.scrollY > window.innerHeight * 0.9) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isGuestMainPage]); // <-- Эффект перезапускается при смене страницы

  const openSidebar = () => {
    setIsSidebarOpen(true);
    window.history.pushState({ sidebarOpen: true }, '');
  };

  const closeSidebar = () => {
    setIsSidebarOpen(false);
    if (window.history.state?.sidebarOpen) {
      window.history.back();
    }
  };

  const finishLogoutTransition = () => {
    if (isGuestMainPage) {
      setLeaving(false);
      return;
    }
    logout();
    setIsSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
    navigate('/', { replace: true });
  };

  const handleLinkClick = () => {
    setIsSidebarOpen(false);
  };

  // Определяем, какой класс давать кнопке
  const menuBtnClass = `layout__floating-menu-btn ${
    isGuestMainPage && isScrolled ? 'layout__floating-menu-btn--dark' : ''
  } ${!isGuestMainPage ? 'layout__floating-menu-btn--default' : ''}`;

  return (
    <div className="layout">
      <button 
        className={menuBtnClass} 
        onClick={openSidebar}
        aria-label="Открыть меню"
      >
        {isAuthenticated && location.pathname === '/' ? (
          <span className="activist-home__menu-icon" aria-hidden="true" />
        ) : <HamburgerIcon />}
      </button>

      <Sidebar 
        isOpen={isSidebarOpen} 
        onClose={closeSidebar} 
        onLogout={() => setLeaving(true)}
        onLinkClick={handleLinkClick} 
      />

      <main className="layout__content">
        <Outlet />
      </main>
      {leaving && (
        <div
          className={isGuestMainPage ? 'layout__logout layout__logout--reveal' : 'layout__logout'}
          aria-hidden="true"
          onAnimationEnd={finishLogoutTransition}
        />
      )}
    </div>
  );
}