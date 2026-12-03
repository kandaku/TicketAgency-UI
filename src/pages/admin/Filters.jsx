import React from 'react';
import { ReferenceSelect } from './ReferenceSelect.jsx';
import { eventField, venueField } from './sections.js';

export function Filters({ tab, section, filters, options, onSubmit }) {
  if (tab === 'venues') return null;
  return (
    <form className="filters" onSubmit={onSubmit}>
      {section.lookup === 'venues' && <ReferenceSelect field={venueField} options={options} value={filters.venue_id} />}
      {section.lookup === 'events' && <ReferenceSelect field={eventField} options={options} value={filters.event_id} />}
      {tab === 'events' && (
        <label className="check"><input name="upcoming" type="checkbox" value="true"
          defaultChecked={filters.upcoming === 'true'} /> Только предстоящие</label>
      )}
      {tab === 'customers' && (
        <label>ФИО или email<input name="search" type="search" maxLength={200} defaultValue={filters.search || ''} /></label>
      )}
      {tab === 'tickets' && (
        <>
          <label>Номер заказа<input name="order_id" type="number" min="1" defaultValue={filters.order_id || ''} /></label>
          <label>Статус
            <select name="status" defaultValue={filters.status || ''}>
              <option value="">Все</option><option value="reserved">Зарезервирован</option>
              <option value="sold">Продан</option><option value="cancelled">Отменён</option>
            </select>
          </label>
        </>
      )}
      <button>Применить</button>
    </form>
  );
}
