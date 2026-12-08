import { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { HamburgerIcon } from './HamburgerIcon';
import './Layout.css';

export function Layout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const location = useLocation();

  // 1. Если произошла смена страницы, а меню открыто - закрываем его
  useEffect(() => {
    if (isSidebarOpen) {
      setIsSidebarOpen(false);
    }
  }, [location.pathname]); // Убрали isSidebarOpen из зависимостей, чтобы не было лишних срабатываний

  // 2. Слушаем кнопку "Назад"
  useEffect(() => {
    const handlePopState = () => {
      setIsSidebarOpen(false);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const openSidebar = () => {
    setIsSidebarOpen(true);
    window.history.pushState({ sidebarOpen: true }, '');
  };

  // Закрытие через крестик или клик по фону (с откатом истории)
  const closeSidebar = () => {
    setIsSidebarOpen(false);
    if (window.history.state?.sidebarOpen) {
      window.history.back();
    }
  };

  // Закрытие при клике на ссылку (просто скрываем, без отката истории, так как ссылка сама изменит URL)
  const handleLinkClick = () => {
    setIsSidebarOpen(false);
  };

  return (
    <div className="layout">
      <header className="layout__topbar">
        <button className="layout__menu-btn" onClick={openSidebar}>
          <HamburgerIcon />
        </button>
      </header>

      <Sidebar 
        isOpen={isSidebarOpen} 
        onClose={closeSidebar} 
        onLinkClick={handleLinkClick} // <-- Новая пропса
      />

      <main className="layout__content">
        <Outlet />
      </main>
    </div>
  );
}