import React, { useEffect, useRef, useState } from 'react';
import { get, mutate } from '../api/client.js';
import { getEvent, getSelectedSeats } from '../api/events.js';
import { readDraft, saveDraft } from '../lib/draft.js';
import { time } from '../lib/format.js';
import { Selection } from '../components/Selection.jsx';
import { CustomerSearch } from '../components/CustomerSearch.jsx';
import { Message } from '../components/Message.jsx';
import { ScreenButton, useNavigate } from '../components/ScreenButton.jsx';

export default function Checkout({ id }) {
  const navigate = useNavigate();
  const mounted = useRef(false);
  const [searchVersion, setSearchVersion] = useState(0);
  const [event, setEvent] = useState(null);
  const [draft, setDraft] = useState(() => readDraft(id));
  const [seats, setSeats] = useState([]);
  const [customer, setCustomer] = useState(null);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  function store(updated) {
    saveDraft(id, updated);
    setDraft(updated);
  }

  useEffect(() => {
    mounted.current = true;
    let active = true;

    async function load() {
      try {
        const eventData = await getEvent(id);
        const saved = readDraft(id);
        const selected = await getSelectedSeats(id, saved.seatIds);
        if (!active) return;
        store({ ...saved, seatIds: selected.map(seat => seat.seat_id) });
        setSeats(selected);
        if (time(eventData.event_date) < Date.now()) setMessage('Мероприятие уже прошло.');
        else if (selected.length !== saved.seatIds.length) setMessage('Часть мест стала недоступна. Проверьте выбор.');

        if (saved.customerId) {
          try {
            const person = await get('/customers/' + saved.customerId, { error: 'Не удалось загрузить выбранного клиента.' });
            if (active) setCustomer(person);
          } catch (error) {
            if (active) setMessage(error.message);
          }
        }
        if (active) setEvent(eventData);
      } catch (error) {
        if (active) setMessage(error.message);
      }
    }

    load();
    return () => { active = false; mounted.current = false; };
  }, [id]);

  function choose(person) {
    setCustomer(person);
    store({ ...draft, customerId: person.customer_id });
  }

  async function addCustomer(submit) {
    submit.preventDefault();
    if (saving || !event) return;
    const form = submit.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    data.full_name = data.full_name.trim();
    data.email = data.email.trim();
    data.phone = data.phone.trim() || null;

    setSaving(true);
    try {
      const result = await mutate('/customers', 'POST', data, 'Не удалось подтвердить добавление клиента.');
      if (!result?.customer_id) throw new Error('Сервер не вернул номер клиента.');
      choose(result);
      setSearchVersion(value => value + 1);
      form.reset();
      setMessage('Клиент добавлен.');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setSaving(false);
    }
  }

  const blocked = saving || !event || time(event.event_date) < Date.now() ||
    !customer || !seats.length || Boolean(draft.uncertainCustomerId);

  async function createOrder() {
    if (blocked) return;
    const pending = { ...draft, uncertainCustomerId: customer.customer_id };
    store(pending);
    setSaving(true);
    setMessage('Создаём заказ…');
    try {
      const order = await mutate('/orders', 'POST', {
        customer_id: customer.customer_id,
        items: seats.map(seat => ({ event_id: id, seat_id: seat.seat_id })),
      }, 'Не удалось создать заказ.');
      if (!order?.order_id) throw new Error('Сервер не вернул номер заказа.');
      saveDraft(id, { seatIds: [] });
      if (mounted.current) navigate('order', { id: order.order_id, created: true });
    } catch (error) {
      setMessage(error.message);
      if (error.status >= 400 && error.status < 500) {
        const updated = { ...pending, uncertainCustomerId: null };
        if (error.status === 409) {
          try {
            const selected = await getSelectedSeats(id, updated.seatIds);
            if (selected.length !== updated.seatIds.length) setMessage(error.message + ' Проверьте обновлённый список мест.');
            updated.seatIds = selected.map(seat => seat.seat_id);
            setSeats(selected);
          } catch {
            setSeats([]);
            setMessage(error.message + ' Вернитесь на схему мест и обновите выбор.');
          }
        }
        store(updated);
      }
    } finally {
      setSaving(false);
    }
  }

  function allowRetry() {
    if (confirm('Вы проверили, что предыдущий заказ не был создан?')) {
      store({ ...draft, uncertainCustomerId: null });
    }
  }

  return (
    <>
      <ScreenButton screen="seats" params={{ id }}>К выбору мест</ScreenButton>
      <h1>Оформление заказа</h1>
      <Message>{message}</Message>
      <div className="split">
        <section className="panel">
          <h2>Клиент</h2>
          <CustomerSearch key={searchVersion} disabled={saving || !event} onSelect={choose} />
          {customer && <p>Выбран клиент: {customer.full_name} · {customer.email}</p>}
          <hr />
          <h2>Новый клиент</h2>
          <form className="fields" onSubmit={addCustomer}>
            <label>ФИО<input name="full_name" required maxLength={200} /></label>
            <label>Email<input name="email" type="email" required maxLength={150} /></label>
            <label>Телефон<input name="phone" type="tel" maxLength={30} /></label>
            <button disabled={saving || !event}>Добавить клиента</button>
          </form>
        </section>
        <aside className="panel">
          <h2>{event?.name ?? 'Места'}</h2>
          <Selection seats={seats} empty="Нет выбранных мест." />
          {draft.uncertainCustomerId && !saving && (
            <div>
              <Message>Результат предыдущей отправки неизвестен. Проверьте список заказов клиента перед повтором.</Message>
              <ScreenButton screen="orders" params={{ customerId: draft.uncertainCustomerId }}>Проверить заказы клиента</ScreenButton>
              <button type="button" className="secondary" onClick={allowRetry}>Повторить после проверки</button>
            </div>
          )}
          <button type="button" disabled={blocked} onClick={createOrder}>Создать заказ</button>
        </aside>
      </div>
    </>
  );
}
