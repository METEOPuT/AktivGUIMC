import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { HamburgerIcon } from './HamburgerIcon';
import './Layout.css';

export function Layout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <div className="layout">
      {/* Верхняя полоска с кнопкой меню */}
      <header className="layout__topbar">
        <button 
          className="layout__menu-btn" 
          onClick={() => setIsSidebarOpen(true)}
          aria-label="Открыть меню"
        >
          <HamburgerIcon />
        </button>
      </header>

      {/* Выезжающее меню */}
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

      {/* Содержимое страницы */}
      <main className="layout__content">
        <Outlet /> {/* Сюда будут рендериться наши страницы */}
      </main>
    </div>
  );
}