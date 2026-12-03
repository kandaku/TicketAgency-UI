import React, { useEffect, useRef } from 'react';
import { date, price, seatName, statuses, time } from '../../lib/format.js';
import { ScreenButton } from '../../components/ScreenButton.jsx';
import { Message } from '../../components/Message.jsx';
import { ReferenceSelect } from './ReferenceSelect.jsx';
import { bulkFields } from './sections.js';

export function Editor({ tab, section, entry, options, close, save, busy, message }) {
  const dialog = useRef(null);
  useEffect(() => {
    dialog.current.showModal();
  }, []);

  const { mode, row } = entry;
  const fields = mode === 'bulk' ? bulkFields : section.fields;
  const title = mode === 'bulk' ? 'Добавить ряды мест' :
    mode === 'add' ? 'Новая запись' : tab === 'tickets' ? 'Билет № ' + row.ticket_id : 'Редактирование № ' + row[section.id];

  return (
    <dialog ref={dialog} id="editor" className="panel editor" aria-labelledby="editor-title" onCancel={event => {
      event.preventDefault();
      if (!busy) close();
    }}>
      <div className="toolbar">
        <h3 id="editor-title">{title}</h3>
        <button type="button" className="secondary" disabled={busy} onClick={close}>Закрыть</button>
      </div>
      {tab === 'tickets' ? (
        <div>
          <p>{row.event_name} · {date(row.event_date)}</p>
          <p>{seatName(row)} · {row.seat_type} · {row.ticket_type_name} · {price(row.price)}</p>
          <p>{statuses[row.status]} · Заказ <ScreenButton screen="order" params={{ id: row.order_id }}>№ {row.order_id}</ScreenButton></p>
        </div>
      ) : (
        <form id="editor-form" onSubmit={event => save(event, fields)}>
          <div className="fields">
            {fields.map(field => {
              const disabled = mode === 'edit' && field.fixed;
              let value = row[field.name] ?? '';
              const stamp = field.type === 'datetime-local' ? time(value) : NaN;
              if (Number.isFinite(stamp)) value = new Date(stamp).toISOString().slice(0, 19);
              if (field.options) return <ReferenceSelect key={field.name} field={field} options={options}
                value={value} required disabled={disabled || busy} />;
              return (
                <label key={field.name}>{field.label}
                  <input name={field.name} type={field.type || 'text'} defaultValue={value}
                    required={!field.optional} disabled={disabled || busy}
                    min={field.min} max={field.max} maxLength={field.maxLength} step={field.step} />
                </label>
              );
            })}
          </div>
          <button disabled={busy}>Сохранить</button>
        </form>
      )}
      <Message>{message}</Message>
    </dialog>
  );
}
