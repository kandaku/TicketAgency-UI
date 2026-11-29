import { API_URL } from './config.js';
import { byId, params, price, readDraft, safe, saveDraft, seatName, time, total } from './common.js';

const id = Number(params.get('id'));
const draft = readDraft(id);
const message = byId('message');
const create = byId('create-order');
const customerForm = byId('customer');
const search = byId('search');
const matches = byId('matches');
let customers = [];
let customer;
let seats = [];
let past = false;
let saving = false;

function showSeats() {
  byId('selection').innerHTML = seats.map(seat =>
    '<li>' + safe(seatName(seat)) + ' — ' + price(seat.price) + '</li>').join('') || '<li>Нет выбранных мест.</li>';
  byId('total').textContent = total(seats);
}

function updateButton() {
  create.disabled = saving || past || !customer || !seats.length || Boolean(draft.uncertainCustomerId);
}

function showUncertain() {
  byId('uncertain').hidden = !draft.uncertainCustomerId;
  if (draft.uncertainCustomerId) {
    byId('check-orders').href = 'orders.html?customer_id=' + Number(draft.uncertainCustomerId);
  }
}

function choose(person) {
  customer = person;
  draft.customerId = person.customer_id;
  saveDraft(id, draft);
  byId('chosen').textContent = 'Выбран клиент: ' + person.full_name + ' · ' + person.email;
  updateButton();
}

async function refreshSeats() {
  const response = await fetch(API_URL + '/events/' + id + '/seats?only_available=true');
  if (!response.ok) throw new Error('Не удалось загрузить свободные места.');
  const map = await response.json();
  seats = map.seats.filter(seat => draft.seatIds.includes(seat.seat_id));
  const removed = seats.length !== draft.seatIds.length;
  draft.seatIds = seats.map(seat => seat.seat_id);
  saveDraft(id, draft);
  showSeats();
  return removed;
}

search.onsubmit = async event => {
  event.preventDefault();
  const note = byId('search-message');
  const button = search.querySelector('button');
  note.textContent = 'Ищем…';
  button.disabled = true;
  matches.length = 1;
  try {
    const query = new URLSearchParams(new FormData(search));
    const response = await fetch(API_URL + '/customers?' + query + '&limit=21');
    if (!response.ok) throw new Error('Не удалось загрузить клиентов.');
    customers = await response.json();
    matches.append(...customers.slice(0, 20).map(person =>
      new Option(person.full_name + ' · ' + person.email, person.customer_id)));
    note.textContent = !customers.length ? 'Клиенты не найдены.' : customers.length > 20 ? 'Уточните запрос, чтобы сузить список.' : '';
  } catch (error) {
    note.textContent = error.message;
  } finally {
    button.disabled = false;
  }
};

matches.onchange = () => {
  const person = customers[matches.selectedIndex - 1];
  if (person && !saving) choose(person);
};

customerForm.onsubmit = async event => {
  event.preventDefault();
  if (saving) return;
  saving = true;
  const button = customerForm.querySelector('button');
  button.disabled = true;
  updateButton();
  const data = Object.fromEntries(new FormData(customerForm));
  data.full_name = data.full_name.trim();
  data.email = data.email.trim();
  data.phone = data.phone.trim() || null;
  try {
    const response = await fetch(API_URL + '/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.customer_id) {
      throw new Error(result?.error || 'Не удалось подтвердить добавление клиента.');
    }
    choose(result);
    matches.value = '';
    customerForm.reset();
    message.textContent = 'Клиент добавлен.';
  } catch (error) {
    message.textContent = error.message;
  } finally {
    saving = false;
    button.disabled = false;
    updateButton();
  }
};

byId('allow-retry').onclick = () => {
  if (saving || !confirm('Вы проверили, что предыдущий заказ не был создан?')) return;
  draft.uncertainCustomerId = null;
  saveDraft(id, draft);
  showUncertain();
  updateButton();
};

create.onclick = async () => {
  if (create.disabled) return;
  saving = true;
  draft.uncertainCustomerId = customer.customer_id;
  saveDraft(id, draft);
  updateButton();
  message.textContent = 'Создаём заказ…';
  let response;
  try {
    response = await fetch(API_URL + '/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_id: customer.customer_id,
        items: seats.map(seat => ({ event_id: id, seat_id: seat.seat_id })),
      }),
    });
    const order = await response.json().catch(() => null);
    if (!response.ok) throw new Error(order?.error || 'Не удалось создать заказ.');
    if (!order?.order_id) throw new Error('Сервер не вернул номер заказа.');
    saveDraft(id, { seatIds: [] });
    location.href = 'order.html?id=' + order.order_id + '&created=true';
  } catch (error) {
    message.textContent = error.message;
    if (response?.status >= 400 && response.status < 500) {
      draft.uncertainCustomerId = null;
      saveDraft(id, draft);
      if (response.status === 409) {
        try {
          const removed = await refreshSeats();
          if (removed) message.textContent += ' Проверьте обновлённый список мест.';
        } catch {
          seats = [];
          showSeats();
          message.textContent += ' Вернитесь на схему мест и обновите выбор.';
        }
      }
    }
  } finally {
    saving = false;
    showUncertain();
    updateButton();
  }
};

byId('back').href = 'event.html?id=' + id;
try {
  if (!Number.isSafeInteger(id) || id < 1) throw new Error('Не указан номер мероприятия.');
  const response = await fetch(API_URL + '/events/' + id);
  if (!response.ok) throw new Error(response.status === 404 ? 'Мероприятие не найдено.' : 'Не удалось загрузить мероприятие.');
  const event = await response.json();
  byId('event-name').textContent = event.name;
  past = time(event.event_date) < Date.now();
  const removed = await refreshSeats();
  if (past) message.textContent = 'Мероприятие уже прошло.';
  else if (removed) message.textContent = 'Часть мест стала недоступна. Проверьте выбор.';
  if (draft.customerId) {
    try {
      const customerResponse = await fetch(API_URL + '/customers/' + Number(draft.customerId));
      if (!customerResponse.ok) throw new Error('Не удалось загрузить выбранного клиента.');
      choose(await customerResponse.json());
    } catch (error) {
      message.textContent = error.message;
    }
  }
  showUncertain();
  updateButton();
} catch (error) {
  message.textContent = error.message;
}

