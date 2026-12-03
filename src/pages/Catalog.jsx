import React, { useEffect, useState } from 'react';
import { date, time } from '../lib/format.js';
import { getOptions } from '../api/reference.js';
import { useList } from '../hooks/useList.js';
import { useListFilters } from '../hooks/useListFilters.js';
import { Pagination } from '../components/Pagination.jsx';
import { ScreenButton } from '../components/ScreenButton.jsx';
import { Message } from '../components/Message.jsx';

export default function Catalog() {
  const { filters, page, setPage, applyFilters } = useListFilters({ venue_id: '', upcoming: 'true' });
  const { rows: events, hasNext, loading, error } = useList('/events', filters, page, 9, 'Не удалось загрузить афишу.');
  const [venues, setVenues] = useState([]);
  const [venueError, setVenueError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    async function loadVenues() {
      try {
        const rows = await getOptions('venues', controller.signal);
        if (!controller.signal.aborted) setVenues(rows);
      } catch (error) {
        if (!controller.signal.aborted) setVenueError(error.message);
      }
    }

    loadVenues();
    return () => controller.abort();
  }, []);

  return (
    <>
      <h1>Афиша</h1>
      <form className="filters" onSubmit={applyFilters}>
        <label>Площадка
          <select name="venue_id" defaultValue={filters.venue_id}>
            <option value="">Все площадки</option>
            {venues.map(row => <option key={row.venue_id} value={row.venue_id}>{row.name}</option>)}
          </select>
        </label>
        <label>Период
          <select name="upcoming" defaultValue={filters.upcoming}>
            <option value="true">Предстоящие</option>
            <option value="false">Все мероприятия</option>
          </select>
        </label>
        <button>Применить</button>
      </form>
      <Message>{loading ? 'Загружаем афишу…' : error || (!events.length && 'Мероприятия не найдены.')}</Message>
      <Message>{venueError}</Message>
      <div className="cards">
        {events.map(event => (
          <article className="panel card" key={event.event_id}>
            <p className="muted">{date(event.event_date)}</p>
            <h2>{event.name}</h2>
            <p>{event.venue_name}</p>
            <ScreenButton className="button" screen="seats" params={{ id: event.event_id }}>
              {time(event.event_date) < Date.now() ? 'Посмотреть места' : 'Выбрать места'}
            </ScreenButton>
          </article>
        ))}
      </div>
      <Pagination page={page} hasNext={hasNext} onChange={setPage} />
    </>
  );
}
