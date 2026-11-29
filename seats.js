import { API_URL } from './config.js';
import { byId, date, params, price, readDraft, safe, saveDraft, seatName, time, total } from './common.js';

const id = Number(params.get('id'));
const draft = readDraft(id);
const free = byId('available');
const grid = byId('seats');
const message = byId('message');
let past = false;
let seats = [];

function showSelection() {
  const selected = seats.filter(seat => draft.seatIds.includes(seat.seat_id));
  byId('selection').innerHTML = selected.map(seat =>
    '<li>' + safe(seatName(seat)) + ' — ' + price(seat.price) + '</li>').join('') || '<li>Места не выбраны.</li>';
  byId('total').textContent = total(selected);
  byId('checkout').hidden = past || !selected.length;
}

function showSeats(map) {
  seats = map.seats;
  const available = new Set(seats.filter(seat => seat.is_available).map(seat => seat.seat_id));
  const previous = draft.seatIds.length;
  draft.seatIds = draft.seatIds.filter(seatId => available.has(seatId));
  if (previous !== draft.seatIds.length) saveDraft(id, draft);

  const rows = {};
  for (const seat of seats) (rows[seat.row_number] ??= []).push(seat);
  grid.innerHTML = Object.entries(rows).map(([number, row]) => `
    <div class="seat-row"><span class="row-number">Ряд ${safe(number)}</span>
      ${row.map(seat => {
        const label = safe(seatName(seat) + ' · ' + (seat.ticket_type_name ?? seat.seat_type) + ' · ' + price(seat.price));
        return `<label class="seat" title="${label}">
          <input type="checkbox" value="${Number(seat.seat_id)}" aria-label="${label}"
            ${!past && draft.seatIds.includes(seat.seat_id) ? 'checked' : ''}
            ${past || !seat.is_available ? 'disabled' : ''}>
          <span>${safe(seat.seat_number)}</span>
        </label>`;
      }).join('')}
    </div>`).join('');
  byId('count').textContent = 'Свободно ' + (past ? 0 : map.available) + ' из ' + map.total;
  message.textContent = past ? 'Мероприятие уже прошло.' : !seats.length ? 'Нет мест для отображения.' :
    previous !== draft.seatIds.length ? 'Недоступные места удалены из выбора.' : '';
  showSelection();
}

grid.onchange = event => {
  const input = event.target;
  if (input.checked && draft.seatIds.length === 20) {
    input.checked = false;
    message.textContent = 'В одном заказе может быть не больше 20 мест.';
    return;
  }
  const seatId = Number(input.value);
  if (input.checked) draft.seatIds.push(seatId);
  else draft.seatIds = draft.seatIds.filter(id => id !== seatId);
  message.textContent = '';
  saveDraft(id, draft);
  showSelection();
};

byId('checkout').href = 'checkout.html?id=' + id;
try {
  if (!Number.isSafeInteger(id) || id < 1) throw new Error('Не указан номер мероприятия.');
  const [response, seatResponse] = await Promise.all([
    fetch(API_URL + '/events/' + id),
    fetch(API_URL + '/events/' + id + '/seats'),
  ]);
  if (!response.ok) throw new Error(response.status === 404 ? 'Мероприятие не найдено.' : 'Не удалось загрузить мероприятие.');
  if (!seatResponse.ok) throw new Error('Не удалось загрузить места.');
  const event = await response.json();
  byId('event-name').textContent = event.name;
  byId('event-info').textContent = date(event.event_date) + ' · ' + event.venue_name;
  past = time(event.event_date) < Date.now();
  free.disabled = past;
  showSeats(await seatResponse.json());
} catch (error) {
  message.textContent = error.message;
}

