import { get } from './client.js';

export function getEvent(id) {
  return get('/events/' + id, { error: 'Не удалось загрузить мероприятие.', notFound: 'Мероприятие не найдено.' });
}

export function getSeats(id) {
  return get('/events/' + id + '/seats', { error: 'Не удалось загрузить места.' });
}

export async function getSelectedSeats(id, seatIds) {
  const map = await get('/events/' + id + '/seats', {
    query: { only_available: true }, error: 'Не удалось загрузить свободные места.',
  });
  return map.seats.filter(seat => seatIds.includes(seat.seat_id));
}
