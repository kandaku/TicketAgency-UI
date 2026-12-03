import React from 'react';
import { ScreenButton } from './ScreenButton.jsx';

export default function Layout({ children }) {
  return (
    <>
      <header>
        <nav className="wrap" aria-label="Основная навигация">
          <ScreenButton className="text-button brand" screen="catalog">Билетное агентство</ScreenButton>
          <ScreenButton screen="catalog">Афиша</ScreenButton>
          <ScreenButton screen="orders">Заказы</ScreenButton>
          <ScreenButton screen="admin">Администрирование</ScreenButton>
        </nav>
      </header>
      <main className="wrap">{children}</main>
    </>
  );
}
