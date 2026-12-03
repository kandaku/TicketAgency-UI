import React, { useEffect, useState } from 'react';
import { get, mutate } from '../api/client.js';
import { date, price, seatName, statuses } from '../lib/format.js';
import { Message } from '../components/Message.jsx';
import { ScreenButton } from '../components/ScreenButton.jsx';

function getOrder(id, signal) {
  return get('/orders/' + id, { signal, notFound: 'Заказ не найден.', error: 'Не удалось загрузить заказ.' });
}

export default function Order({ id, created = false }) {
  const [order, setOrder] = useState(null);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function loadOrder() {
      try {
        const data = await getOrder(id, controller.signal);
        if (controller.signal.aborted) return;
        setOrder(data);
        if (created) setMessage('Заказ создан. Места зарезервированы.');
      } catch (error) {
        if (!controller.signal.aborted) setMessage(error.message);
      }
    }

    loadOrder();
    return () => controller.abort();
  }, [id, created]);

  async function change(path, question, success) {
    if (saving || !confirm(question)) return;
    setSaving(true);
    setMessage('Выполняем…');
    let updated;
    let note;
    try {
      updated = await mutate(path, 'POST', null, 'Не удалось изменить заказ.');
      note = success;
    } catch (error) {
      note = error.message;
    }
    try {
      setOrder(Array.isArray(updated?.tickets) ? updated : await getOrder(id));
      setSaving(false);
    } catch {
      note += ' Обновите страницу, чтобы проверить состояние заказа.';
    }
    setMessage(note);
  }

  return (
    <>
      <ScreenButton screen="orders">К списку заказов</ScreenButton>
      <h1>{order ? 'Заказ № ' + order.order_id : 'Карточка заказа'}</h1>
      {order && <p className="muted">{order.customer_name} · {date(order.order_date)}</p>}
      <Message>{message}</Message>
      {order && (
        <div className="split">
          <section className="panel">
            <h2>Билеты</h2>
            {order.tickets.map(ticket => (
              <article className="ticket" key={ticket.ticket_id}>
                <h3>{ticket.event_name} · {seatName(ticket)}</h3>
                <p>{statuses[ticket.status]} · {price(ticket.price)}</p>
                {ticket.status !== 'cancelled' && (
                  <button type="button" className="danger" disabled={saving} onClick={() =>
                    change('/tickets/' + ticket.ticket_id + '/cancel', 'Отменить этот билет?', 'Билет отменён.')}>
                    Отменить билет
                  </button>
                )}
              </article>
            ))}
          </section>
          <aside className="panel">
            <p>{statuses[order.status]}</p><p>Итого <strong>{price(order.total)}</strong></p>
            {order.status === 'new' && (
              <button type="button" disabled={saving} onClick={() =>
                change('/orders/' + id + '/pay', 'Отметить заказ оплаченным?', 'Оплата отмечена.')}>
                Отметить оплату
              </button>
            )}
            {['new', 'paid'].includes(order.status) && (
              <button type="button" className="danger" disabled={saving} onClick={() =>
                change('/orders/' + id + '/cancel', 'Отменить заказ и освободить места?', 'Заказ отменён.')}>
                Отменить заказ
              </button>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
