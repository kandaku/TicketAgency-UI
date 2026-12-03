import React, { useEffect, useState } from 'react';
import { API_URL } from './api/client.js';
import Layout from './components/Layout.jsx';
import { Message } from './components/Message.jsx';
import { NavigationContext } from './components/ScreenButton.jsx';
import Catalog from './pages/Catalog.jsx';
import Seats from './pages/Seats.jsx';
import Checkout from './pages/Checkout.jsx';
import Orders from './pages/Orders.jsx';
import Order from './pages/Order.jsx';
import Admin from './pages/admin/Admin.jsx';

const screens = {
  catalog: { component: Catalog, title: 'Афиша' },
  seats: { component: Seats, title: 'Выбор мест' },
  checkout: { component: Checkout, title: 'Оформление заказа' },
  orders: { component: Orders, title: 'Заказы' },
  order: { component: Order, title: 'Карточка заказа' },
  admin: { component: Admin, title: 'Администрирование' },
};

export default function App() {
  const [screen, setScreen] = useState({ name: 'catalog', params: {} });
  const { component: Page, title } = screens[screen.name];

  useEffect(() => {
    document.title = title + ' · Билетное агентство';
    window.scrollTo(0, 0);
  }, [screen, title]);

  function navigate(name, params = {}) {
    setScreen({ name, params });
  }

  return (
    <NavigationContext.Provider value={navigate}>
      <Layout>
        {API_URL ? <Page key={screen.params.id ?? screen.name} {...screen.params} /> :
          <Message>Укажите API_URL в настройках фронтенда.</Message>}
      </Layout>
    </NavigationContext.Provider>
  );
}
