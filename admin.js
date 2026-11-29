import { API_URL } from './config.js';
import { byId, date, pageNumber, params, price, safe, seatName, showPages, statuses, time, venue } from './common.js';

const tabs = {
  venues: ['Площадки', 'venue_id', { name: 'Название', address: 'Адрес', capacity: 'Вместимость', seat_map: 'Путь к схеме' }],
  seats: ['Места', 'seat_id', { venue_id: 'Площадка', row_number: 'Ряд', seat_number: 'Место', seat_type: 'Тип' }],
  events: ['Мероприятия', 'event_id', { name: 'Название', event_date: 'Дата', venue_id: 'Площадка' }],
  'ticket-types': ['Типы билетов', 'ticket_type_id', { event_id: 'Мероприятие', name: 'Название', seat_type: 'Тип места', price: 'Цена' }],
  customers: ['Клиенты', 'customer_id', { full_name: 'ФИО', email: 'Email', phone: 'Телефон' }],
  tickets: ['Билеты', 'ticket_id', { event_name: 'Мероприятие', place: 'Место', price: 'Цена', status: 'Статус', order_id: 'Заказ' }],
};

const tab = params.get('tab') || 'venues';
const filters = byId('filters');
const editor = byId('editor');
const editorControls = byId('editor-controls');
const form = byId('editor-form');
const fields = byId('editor-fields');
const rows = byId('rows');
const message = byId('message');
const editorMessage = byId('editor-message');
const options = {};
let query = new URLSearchParams();
let page = 1;
let mode = '';
let editId = null;
let busy = false;

function fillSelects(container) {
  for (const select of container.querySelectorAll('[data-source]')) {
    const rows = options[select.dataset.source] ?? [];
    select.insertAdjacentHTML('beforeend', rows.map(row =>
      `<option value="${Number(row[select.name])}">${safe(row.name)} · № ${safe(row[select.name])}</option>`).join(''));
  }
}

function cell(row, key) {
  if (key === 'place') return safe(seatName(row));
  if (key === 'status') return safe(statuses[row.status]);
  if (key === 'price') return price(row.price);
  if (key === 'event_date') return date(row.event_date);
  if (key === 'order_id') return `<a href="order.html?id=${Number(row.order_id)}">№ ${safe(row.order_id)}</a>`;
  if (key === 'venue_id' || key === 'event_id') {
    const list = options[key === 'venue_id' ? 'venues' : 'events'] ?? [];
    return safe(list.find(item => item[key] === row[key])?.name ?? row[key]);
  }
  if (key === 'seat_map' && row[key] === 'null') return '—';
  return safe(row[key]);
}

async function load(next = 1) {
  message.textContent = 'Загружаем данные…';
  try {
    const response = await fetch(API_URL + '/' + tab + '?' + query + '&limit=21&offset=' + (next - 1) * 20);
    if (!response.ok) throw new Error('Не удалось загрузить записи.');
    const list = await response.json();
    if (!list.length && next > 1) return load(next - 1);
    page = next;
    const [, key, columns] = tabs[tab];
    rows.innerHTML = list.slice(0, 20).map(item => {
      const row = tab === 'venues' ? venue(item) : item;
      const id = Number(row[key]);
      const buttons = tab === 'tickets'
        ? `<button type="button" data-open="${id}">Открыть</button>
           ${row.status === 'cancelled' ? '' : `<button type="button" class="danger" data-remove="${id}">Отменить</button>`}`
        : `${tab === 'events' ? `<a href="event.html?id=${id}">Схема мест</a>` : ''}
           <button type="button" data-open="${id}">Редактировать</button>
           <button type="button" class="danger" data-remove="${id}">Удалить</button>`;
      return '<tr><td>' + id + '</td>' + Object.keys(columns).map(field =>
        '<td>' + cell(row, field) + '</td>').join('') + '<td class="actions">' + buttons + '</td></tr>';
    }).join('');
    message.textContent = list.length ? '' : 'Записи не найдены.';
    showPages(next, list.length > 20);
  } catch (error) {
    message.textContent = error.message;
  }
}

async function openEditor(action, id = null) {
  if (busy) return;
  busy = true;
  mode = action;
  editId = id;
  try {
    let row = Object.fromEntries(query);
    if (id) {
      const response = await fetch(API_URL + '/' + tab + '/' + id);
      if (!response.ok) throw new Error(response.status === 404 ? 'Запись не найдена.' : 'Не удалось загрузить запись.');
      row = await response.json();
    }
    if (tab === 'tickets') {
      byId('ticket-details').innerHTML = `<p>${safe(row.event_name)} · ${date(row.event_date)}</p>
        <p>${safe(seatName(row))} · ${safe(row.seat_type)} · ${safe(row.ticket_type_name)} · ${price(row.price)}</p>
        <p>${safe(statuses[row.status])} · Заказ <a href="order.html?id=${Number(row.order_id)}">№ ${safe(row.order_id)}</a></p>`;
    } else {
      if (id && tab === 'venues') row = venue(row);
      const template = byId('form-' + (action === 'bulk' ? 'bulk' : tab));
      fields.innerHTML = template.content.querySelector('.edit-fields').innerHTML;
      fillSelects(fields);
      for (const input of fields.querySelectorAll('[name]')) {
        const value = row[input.name];
        if (value != null) {
          input.value = input.type === 'datetime-local'
            ? new Date(time(value)).toISOString().slice(0, 19) : value === 'null' ? '' : value;
        }
        if (action === 'edit' && input.hasAttribute('data-fixed')) input.disabled = true;
      }
    }
    byId('editor-title').textContent = action === 'bulk' ? 'Добавить ряды мест' :
      action === 'add' ? 'Новая запись' : tab === 'tickets' ? 'Билет № ' + id : 'Редактирование № ' + id;
    editorMessage.textContent = '';
    editor.showModal();
  } catch (error) {
    message.textContent = error.message;
  } finally {
    busy = false;
  }
}

form.onsubmit = async event => {
  event.preventDefault();
  if (busy) return;
  const data = {};
  for (const [key, raw] of new FormData(form)) {
    const input = form.elements[key];
    const value = raw.trim();
    if (input.required && !value) {
      editorMessage.textContent = 'Заполните обязательное поле.';
      input.focus();
      return;
    }
    data[key] = !value ? null : input.type === 'number' || input.dataset.source ? Number(value) : value;
  }
  busy = editorControls.disabled = true;
  editorMessage.textContent = 'Сохраняем…';
  try {
    const path = mode === 'bulk' ? '/seats/bulk' : '/' + tab + (editId ? '/' + editId : '');
    const response = await fetch(API_URL + path, {
      method: editId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok) throw new Error(result?.error || 'Не удалось сохранить запись.');
    await load(editId ? page : 1);
    message.textContent = mode === 'bulk' ? 'Добавлено мест: ' + result.created + '.' :
      editId ? 'Изменения сохранены.' : 'Запись добавлена.';
    editor.close();
  } catch (error) {
    editorMessage.textContent = error.message;
  } finally {
    busy = editorControls.disabled = false;
  }
};

rows.onclick = async event => {
  const button = event.target.closest('button');
  if (!button || busy) return;
  if (button.dataset.open) {
    openEditor('edit', Number(button.dataset.open));
    return;
  }
  const id = Number(button.dataset.remove);
  const ticket = tab === 'tickets';
  if (!id || !confirm(ticket ? 'Отменить билет № ' + id + '?' : 'Удалить запись № ' + id + '?')) return;
  busy = true;
  try {
    const path = ticket ? '/tickets/' + id + '/cancel' : '/' + tab + '/' + id;
    const response = await fetch(API_URL + path, { method: ticket ? 'POST' : 'DELETE' });
    if (!response.ok) {
      const result = await response.json().catch(() => null);
      throw new Error(result?.error || 'Не удалось выполнить операцию.');
    }
    await load(page);
    message.textContent = ticket ? 'Билет отменён.' : 'Запись удалена.';
  } catch (error) {
    message.textContent = error.message;
  } finally {
    busy = false;
  }
};

editor.oncancel = event => {
  if (editorControls.disabled) event.preventDefault();
};
byId('add').onclick = () => openEditor('add');
byId('bulk').onclick = () => openEditor('bulk');
if (tab === 'system') {
  byId('system').hidden = false;
  byId('swagger').href = API_URL + '/api-docs/';
  byId('spec').href = API_URL + '/api-docs.json';
  byId('check-api').onclick = async () => {
    message.textContent = 'Проверяем API…';
    try {
      const response = await fetch(API_URL + '/health');
      if (!response.ok) throw new Error('API или база данных недоступны.');
      const health = await response.json();
      message.textContent = health.database === 'connected' ? 'API отвечает. База данных подключена.' : 'База данных недоступна.';
    } catch (error) {
      message.textContent = error.message;
    }
  };
} else if (Object.hasOwn(tabs, tab)) {
  const [title, , columns] = tabs[tab];
  byId('section-title').textContent = title;
  byId('columns').innerHTML = ['№', ...Object.values(columns), 'Действия'].map(label => '<th>' + label + '</th>').join('');
  const template = byId('form-' + tab);
  const filterFields = template.content.querySelector('.filter-fields');
  try {
    for (const source of ['venues', 'events']) {
      if (!template.content.querySelector('[data-source="' + source + '"]')) continue;
      options[source] = [];
      for (let offset = 0; ; offset += 200) {
        const response = await fetch(API_URL + '/' + source + '?limit=200&offset=' + offset);
        if (!response.ok) throw new Error('Не удалось загрузить список для формы.');
        const data = await response.json();
        options[source].push(...(source === 'venues' ? data.map(venue) : data));
        if (data.length < 200) break;
      }
    }
    byId('filter-fields').innerHTML = filterFields.innerHTML;
    fillSelects(filters);
    filters.elements.tab.value = tab;
    for (const field of byId('filter-fields').querySelectorAll('[name]')) {
      const value = params.get(field.name) || '';
      if (field.type === 'checkbox') field.checked = value === field.value;
      else field.value = value;
    }
    query = new URLSearchParams(new FormData(filters));
    query.delete('tab');
    filters.hidden = !filterFields.children.length;
    byId('add').hidden = tab === 'tickets';
    form.hidden = tab === 'tickets';
    byId('bulk').hidden = tab !== 'seats';
    byId('hint').hidden = tab !== 'ticket-types';
    byId('records').hidden = false;
    busy = true;
    await load(pageNumber);
    busy = false;
  } catch (error) {
    message.textContent = error.message;
  }
} else {
  message.textContent = 'Раздел не найден.';
}

document.querySelector('.tabs a[href="admin.html?tab=' + (Object.hasOwn(tabs, tab) || tab === 'system' ? tab : 'invalid') + '"]')
  ?.setAttribute('aria-current', 'page');

