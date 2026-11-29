import { API_URL } from './config.js';
import { byId, date, pageNumber, params, safe, showPages, time, venue } from './common.js';

const filters = byId('filters');
const message = byId('message');
const events = byId('events');
const select = byId('venue');
const venueId = params.get('venue_id') || '';
const upcoming = params.get('upcoming') === 'false' ? 'false' : 'true';
filters.elements.upcoming.value = upcoming;

async function loadEvents() {
  const query = new URLSearchParams({ venue_id: venueId, upcoming });
  try {
    const response = await fetch(API_URL + '/events?' + query + '&limit=10&offset=' + (pageNumber - 1) * 9);
    if (!response.ok) throw new Error('Не удалось загрузить афишу.');
    const rows = await response.json();
    events.innerHTML = rows.slice(0, 9).map(event => `
      <article class="panel card">
        <p class="muted">${date(event.event_date)}</p>
        <h2>${safe(event.name)}</h2>
        <p>${safe(event.venue_name)}</p>
        <a class="button" href="event.html?id=${Number(event.event_id)}">${time(event.event_date) < Date.now() ? 'Посмотреть места' : 'Выбрать места'}</a>
      </article>`).join('');
    message.textContent = rows.length ? '' : 'Мероприятия не найдены.';
    showPages(pageNumber, rows.length > 9);
  } catch (error) {
    message.textContent = error.message;
  }
}

async function loadVenues() {
  const venues = [];
  for (let offset = 0; ; offset += 200) {
    const response = await fetch(API_URL + '/venues?limit=200&offset=' + offset);
    if (!response.ok) throw new Error('Не удалось загрузить площадки.');
    const rows = await response.json();
    venues.push(...rows.map(venue));
    if (rows.length < 200) break;
  }
  select.insertAdjacentHTML('beforeend', venues.map(row =>
    `<option value="${Number(row.venue_id)}">${safe(row.name)}</option>`).join(''));
  if (venueId) select.value = venueId;
}

loadEvents();
loadVenues().catch(error => { message.textContent = error.message; });

