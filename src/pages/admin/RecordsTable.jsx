import React from 'react';
import { date, price, seatName, statuses } from '../../lib/format.js';
import { ScreenButton } from '../../components/ScreenButton.jsx';

export function RecordsTable({ tab, section, options, rows, busy, open, remove }) {
  function cell(row, key) {
    if (key === 'place') return seatName(row);
    if (key === 'status') return statuses[row.status] ?? '—';
    if (key === 'price') return price(row.price);
    if (key === 'event_date') return date(row.event_date);
    if (key === 'order_id') return <ScreenButton screen="order" params={{ id: row.order_id }}>№ {row.order_id}</ScreenButton>;
    if (key === 'venue_id' || key === 'event_id') return options.find(item => item[key] === row[key])?.name ?? row[key];
    return row[key] ?? '—';
  }

  return (
  <div className="table-wrap">
    <table>
      <thead><tr><th>№</th>{Object.values(section.columns).map(label => <th key={label}>{label}</th>)}<th>Действия</th></tr></thead>
      <tbody>
        {rows.map(row => {
          const id = row[section.id];
          const ticket = tab === 'tickets';
          return (
            <tr key={id}>
              <td>{id}</td>
              {Object.keys(section.columns).map(key => <td key={key}>{cell(row, key)}</td>)}
              <td className="actions">
                {tab === 'events' && <ScreenButton screen="seats" params={{ id }}>Схема мест</ScreenButton>}
                <button type="button" disabled={busy} onClick={() => open('edit', id)}>{ticket ? 'Открыть' : 'Редактировать'}</button>
                {(!ticket || row.status !== 'cancelled') && (
                  <button type="button" className="danger" disabled={busy} onClick={() => remove(id)}>
                    {ticket ? 'Отменить' : 'Удалить'}
                  </button>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
  );
}
