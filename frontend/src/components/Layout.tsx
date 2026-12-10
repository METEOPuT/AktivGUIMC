import { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { HamburgerIcon } from './HamburgerIcon';
import './Layout.css';

export function Layout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setIsSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handlePopState = () => setIsSidebarOpen(false);
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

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

  const handleLinkClick = () => {
    setIsSidebarOpen(false);
  };

  return (
    <div className="layout">
      {/* Кнопка теперь "парит" в левом верхнем углу на всех страницах */}
      <button 
        className="layout__floating-menu-btn" 
        onClick={openSidebar}
        aria-label="Открыть меню"
      >
        <HamburgerIcon />
      </button>

      <Sidebar 
        isOpen={isSidebarOpen} 
        onClose={closeSidebar} 
        onLinkClick={handleLinkClick} 
      />

      <main className="layout__content">
        <Outlet />
      </main>
    </div>
  );
}