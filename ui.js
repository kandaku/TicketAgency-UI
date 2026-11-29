const currency = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const dayTime = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC',
});
const numericDate = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'UTC',
});

export const orderStatuses = { new: 'Новый', paid: 'Оплачен', cancelled: 'Отменён' };
const ticketStatuses = { reserved: 'Зарезервирован', sold: 'Продан', cancelled: 'Отменён' };

export const price = value => value == null ? '—' : currency.format(Number(value));
export function timestamp(value) {
  if (!value) return NaN;
  const input = String(value).replace(' ', 'T');
  return Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(input) ? input : input + 'Z');
}

export function date(value, compact = false) {
  const time = timestamp(value);
  return Number.isFinite(time) ? (compact ? numericDate : dayTime).format(time) : '—';
}

// API strings go through text nodes, including server-supplied error messages.
export function el(tag, attributes = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) {
    if (value == null || value === false) continue;
    if (key === 'class') element.className = value;
    else if (key === 'onClick') element.addEventListener('click', value);
    else element.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat(Infinity)) {
    if (child != null && child !== false) element.append(child);
  }
  return element;
}

export function button(text, onClick, options = {}) {
  const { style = '', ...attrs } = options;
  return el('button', { type: 'button', class: `button ${style}`, onClick, ...attrs }, text);
}

export function actionLink(text, href, style = 'secondary') {
  return el('a', { href, class: `button ${style}` }, text);
}

export function heading(title, details, parent) {
  return el('div', { class: 'page-heading' },
    parent && el('a', { class: 'back-link', href: parent.href }, parent.label),
    el('h1', { tabindex: '-1' }, title),
    details && el('p', {}, details));
}

export function status(kind, value) {
  const labels = kind === 'order' ? orderStatuses : ticketStatuses;
  const known = Object.hasOwn(labels, value);
  return el('span', { class: `badge badge-${known ? value : 'unknown'}` }, known ? labels[value] : 'Неизвестен');
}

export function notice(message, type = '', action) {
  return el('div', { class: `notice ${type}`, role: type === 'error' ? 'alert' : 'status' },
    el('p', {}, message), action);
}

export function selectField(label, values, selected, callback) {
  const select = el('select', {},
    values.map(([value, name]) => el('option', { value, selected: String(value) === String(selected) }, name)));
  select.addEventListener('change', () => callback(select.value));
  return el('label', { class: 'field' }, el('span', {}, label), select);
}

export function pager(page, hasNext, onChange) {
  return el('nav', { class: 'pager', 'aria-label': 'Страницы результатов' },
    button('Назад', () => onChange(page - 1), { style: 'secondary', disabled: page <= 1 }),
    el('span', { 'aria-current': 'page' }, `Страница ${page}`),
    button('Далее', () => onChange(page + 1), { style: 'secondary', disabled: !hasNext }));
}

export function table(headers, rows) {
  const caption = headers.join(', ');
  return el('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': caption },
    el('table', {},
      el('thead', {}, el('tr', {}, headers.map(label => el('th', { scope: 'col' }, label)))),
      el('tbody', {}, rows.map(row => el('tr', {}, row.map(cell => el('td', {}, cell)))))));
}

export function confirmAction(title, description, text, danger = false) {
  const dialog = document.querySelector('#confirm');
  dialog.querySelector('form').reset();
  dialog.returnValue = '';
  dialog.querySelector('#confirm-title').textContent = title;
  dialog.querySelector('#confirm-description').textContent = description;
  const action = dialog.querySelector('#confirm-action');
  action.textContent = text;
  action.className = danger ? 'button danger' : 'button';
  dialog.showModal();
  return new Promise(resolve => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'accept'), { once: true });
  });
}


