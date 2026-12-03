import React, { useEffect, useState } from 'react';
import { getEvent, getSeats } from '../api/events.js';
import { readDraft, saveDraft } from '../lib/draft.js';
import { date, price, seatName, time } from '../lib/format.js';
import { Selection } from '../components/Selection.jsx';
import { Message } from '../components/Message.jsx';
import { ScreenButton } from '../components/ScreenButton.jsx';

export default function Seats({ id }) {
  const [event, setEvent] = useState(null);
  const [map, setMap] = useState(null);
  const [draft, setDraft] = useState(() => readDraft(id));
  const [onlyFree, setOnlyFree] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [eventData, seatsData] = await Promise.all([getEvent(id), getSeats(id)]);
        if (!active) return;
        const saved = readDraft(id);
        const available = new Set(seatsData.seats.filter(seat => seat.is_available).map(seat => seat.seat_id));
        const seatIds = saved.seatIds.filter(seatId => available.has(seatId));

        setEvent(eventData);
        setMap(seatsData);
        if (seatIds.length !== saved.seatIds.length) {
          const updated = { ...saved, seatIds };
          saveDraft(id, updated);
          setDraft(updated);
          setMessage('Недоступные места удалены из выбора.');
        }
      } catch (error) {
        if (active) setMessage(error.message);
      }
    }

    load();
    return () => { active = false; };
  }, [id]);

  const past = event && time(event.event_date) < Date.now();
  const seats = map?.seats ?? [];
  const selected = seats.filter(seat => draft.seatIds.includes(seat.seat_id));
  const rows = {};
  for (const seat of seats) {
    if (!onlyFree || seat.is_available) (rows[seat.row_number] ??= []).push(seat);
  }

  function selectSeat(seatId, checked) {
    if (checked && draft.seatIds.length >= 20) {
      setMessage('В одном заказе может быть не больше 20 мест.');
      return;
    }
    const seatIds = checked ? [...draft.seatIds, seatId] : draft.seatIds.filter(value => value !== seatId);
    const updated = { ...draft, seatIds };
    saveDraft(id, updated);
    setDraft(updated);
    setMessage('');
  }

  return (
    <>
      <ScreenButton screen="catalog">К афише</ScreenButton>
      <h1>{event?.name ?? 'Выбор мест'}</h1>
      {event && <p className="muted">{date(event.event_date)} · {event.venue_name}</p>}
      <Message>{past ? 'Мероприятие уже прошло.' : message}</Message>
      <div className="split">
        <section className="panel">
          <h2>Схема мест</h2>
          <label className="check"><input type="checkbox" checked={onlyFree} disabled={!map || past}
            onChange={event => setOnlyFree(event.target.checked)} /> Только свободные</label>
          <p className="stage">Сцена</p>
          <div className="seat-rows" tabIndex="0" aria-label="Места по рядам">
            {Object.entries(rows).map(([row, chairs]) => (
              <div className="seat-row" key={row}>
                <span className="row-number">Ряд {row}</span>
                {chairs.map(seat => {
                  const label = seatName(seat) + ' · ' + (seat.ticket_type_name ?? seat.seat_type) + ' · ' + price(seat.price);
                  return (
                    <label className="seat" title={label} key={seat.seat_id}>
                      <input type="checkbox" aria-label={label} disabled={past || !seat.is_available}
                        checked={!past && draft.seatIds.includes(seat.seat_id)}
                        onChange={event => selectSeat(seat.seat_id, event.target.checked)} />
                      <span>{seat.seat_number}</span>
                    </label>
                  );
                })}
              </div>
            ))}
          </div>
          {map && !Object.keys(rows).length && <p className="muted">{onlyFree ? 'Свободных мест нет.' : 'Нет мест для отображения.'}</p>}
          <p className="muted">✓ Выбрано · × Недоступно</p>
          {map && <p>Свободно {past ? 0 : map.available} из {map.total}</p>}
        </section>
        <aside className="panel">
          <h2>Выбранные места</h2>
          <Selection seats={selected} />
          {!past && selected.length > 0 && <ScreenButton className="button" screen="checkout" params={{ id }}>К оформлению</ScreenButton>}
        </aside>
      </div>
    </>
  );
}
