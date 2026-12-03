import React, { useState } from 'react';
import { tabs } from './sections.js';
import { Records } from './Records.jsx';
import { System } from './System.jsx';

export default function Admin({ initialTab = 'venues' }) {
  const [tab, setTab] = useState(initialTab);
  return (
    <>
      <h1>Администрирование</h1>
      <nav className="tabs" aria-label="Справочники">
        {Object.keys(tabs).concat('system').map(key => (
          <button type="button" className="text-button" key={key} onClick={() => setTab(key)} aria-current={tab === key ? 'page' : undefined}>
            {key === 'system' ? 'Сервис' : tabs[key].title}
          </button>
        ))}
      </nav>
      {tab === 'system' ? <System /> : <Records key={tab} tab={tab} section={tabs[tab]} />}
    </>
  );
}
