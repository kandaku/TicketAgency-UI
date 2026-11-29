import { get, post } from './api.js';
import { actionLink, button, confirmAction, date, el, heading, notice, orderStatuses, pager, price, selectField, status, table, timestamp } from './ui.js';
import { customerForm, customerSearch } from './customers.js';

const main = document.querySelector('main');
const header = document.querySelector('.site-header');
const drafts = new Map();
const pageSizes = { events: 9, orders: 15 };
const maxSeats = 20;
let active;
let writeInProgress = false;
let latestCatalog = '#/events';
let latestOrders = '#/orders';
let recentOrder;

const positive = value => /^\d+$/.test(String(value ?? '')) && Number.isSafeInteger(Number(value)) && Number(value) > 0 ? Number(value) : null;
const isPast = event => timestamp(event.event_date) < Date.now();
const seatName = seat => `Ряд ${seat.row_number}, место ${seat.seat_number}`;
const seatsPath = id => `#/events/${id}`;
const checkoutPath = id => seatsPath(id) + '/checkout';
const orderPath = id => `#/orders/${id}`;
const go = hash => { if (location.hash !== hash) location.hash = hash; else route(); };

document.querySelector('.skip-link').addEventListener('click', event => {
  event.preventDefault();
  main.focus();
});

function listPath(resource, query) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value != null && value !== '' && (key !== 'page' || value > 1)) search.set(key, value);
  }
  return '#/' + resource + (search.size ? '?' + search : '');
}

function getDraft(eventId) {
  if (drafts.has(eventId)) return drafts.get(eventId);
  let saved;
  try { saved = JSON.parse(sessionStorage.getItem('ticket-draft-' + eventId)); } catch { /* Storage is optional. */ }
  const draft = {
    seatIds: Array.isArray(saved?.seatIds) ? new Set(saved.seatIds.map(positive).filter(Boolean).slice(0, maxSeats)) : new Set(),
    customerId: positive(saved?.customerId),
    uncertainCustomerId: positive(saved?.uncertainCustomerId),
  };
  drafts.set(eventId, draft);
  return draft;
}

function saveDraft(eventId, draft) {
  try {
    sessionStorage.setItem('ticket-draft-' + eventId, JSON.stringify({ ...draft, seatIds: [...draft.seatIds] }));
  } catch { /* The in-memory draft is still available. */ }
}

function updateDraft(eventId, draft, seats) {
  const allowed = new Set(seats.filter(seat => seat.is_available).map(seat => seat.seat_id));
  const removed = [...draft.seatIds].filter(id => !allowed.has(id));
  removed.forEach(id => draft.seatIds.delete(id));
  if (removed.length) saveDraft(eventId, draft);
  return removed.length;
}

function selectedSeats(draft, seats) {
  return seats.filter(seat => draft.seatIds.has(seat.seat_id));
}

function setPage(ctx, title, ...nodes) {
  if (ctx.signal.aborted) return;
  document.title = title + ' · Билетное агентство';
  main.replaceChildren(...nodes);
  main.removeAttribute('aria-busy');
  if (!ctx.focused) {
    window.scrollTo(0, 0);
    main.querySelector('h1')?.focus({ preventScroll: true });
    ctx.focused = true;
  }
}

async function route() {
  if (writeInProgress) {
    history.replaceState(null, '', active.hash || '#/events');
    return;
  }
  active?.controller.abort();
  const controller = new AbortController();
  const hash = location.hash;
  const [path, search] = (hash.slice(1) || '/events').split('?');
  const params = new URLSearchParams(search);
  const ctx = { controller, signal: controller.signal, hash, focused: false };
  active = ctx;
  const orders = path === '/orders' || path.startsWith('/orders/');
  for (const link of header.querySelectorAll('[data-nav]')) {
    if (link.dataset.nav === (orders ? 'orders' : 'events')) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  main.setAttribute('aria-busy', 'true');
  const loadingTitle = orders ? 'Заказы' : 'Афиша';
  main.replaceChildren(heading(loadingTitle), el('p', { class: 'loading', role: 'status' }, 'Загружаем данные…'));

  const eventRoute = /^\/events\/(\d+)(\/checkout)?$/.exec(path);
  const orderRoute = /^\/orders\/(\d+)$/.exec(path);
  try {
    if (path === '/events') await showCatalog(ctx, params);
    else if (path === '/orders') await showOrders(ctx, params);
    else if (eventRoute && positive(eventRoute[1])) {
      const id = Number(eventRoute[1]);
      if (eventRoute[2]) await showCheckout(ctx, id);
      else await showSeats(ctx, id);
    } else if (orderRoute && positive(orderRoute[1])) {
      const order = await get('orders/' + orderRoute[1], undefined, ctx.signal);
      showOrder(ctx, order);
    } else {
      setPage(ctx, 'Страница не найдена', heading('Страница не найдена'), actionLink('К афише', latestCatalog));
    }
  } catch (error) {
    if (ctx.signal.aborted) return;
    const title = error.status === 404 ? 'Запись не найдена' : 'Не удалось загрузить данные';
    const back = actionLink(orders ? 'К заказам' : 'К афише', orders ? latestOrders : latestCatalog);
    const retry = button('Повторить', route, { style: 'secondary' });
    setPage(ctx, title, heading(title),
      notice(error.message, 'error', error.status === 404 ? back : retry));
  }
}

let venues;
async function getVenues(signal) {
  if (venues) return venues;
  const all = [];
  const limit = 200;
  for (let offset = 0; ; offset += limit) {
    const rows = await get('venues', { limit, offset }, signal);
    all.push(...rows.map(row => [
      row.venue_id ?? row.id_площадки ?? row.id_Площадки,
      row.name ?? row.название ?? row.Название,
    ]).filter(([id, name]) => positive(id) && name));
    if (rows.length < limit) break;
  }
  venues = all;
  return venues;
}

async function showCatalog(ctx, params) {
  const venue = positive(params.get('venue'));
  const allPeriods = params.get('period') === 'all';
  const page = Math.min(positive(params.get('page')) ?? 1, 99999);
  const limit = pageSizes.events;
  const query = { venue, period: allPeriods ? 'all' : null, page };
  latestCatalog = listPath('events', query);
  const [rows, venueOptions] = await Promise.all([
    get('events', { venue_id: venue, upcoming: allPeriods ? null : true, limit: limit + 1, offset: (page - 1) * limit }, ctx.signal),
    getVenues(ctx.signal),
  ]);
  if (venue && !venueOptions.some(([id]) => Number(id) === venue)) {
    go(listPath('events', { ...query, venue: null, page: 1 }));
    return;
  }
  const venueField = selectField('Площадка', [['', 'Все площадки'], ...venueOptions], venue ?? '',
    value => go(listPath('events', { ...query, venue: value, page: 1 })));
  const upcoming = el('input', { type: 'checkbox', checked: !allPeriods });
  upcoming.addEventListener('change', () => go(listPath('events', { ...query, period: upcoming.checked ? null : 'all', page: 1 })));

  const cards = rows.slice(0, limit).map(event => {
    const past = isPast(event);
    return el('article', { class: 'event-card' },
      el('time', { datetime: event.event_date }, date(event.event_date)),
      el('h2', {}, event.name),
      el('p', { class: 'muted' }, event.venue_name),
      actionLink(past ? 'Посмотреть места' : 'Выбрать места', seatsPath(event.event_id), past ? 'secondary' : ''));
  });
  const message = page > 1 ? 'На этой странице нет мероприятий.' : 'Мероприятия по выбранным фильтрам не найдены.';
  const clear = allPeriods && !venue ? null : actionLink('Сбросить фильтры', listPath('events', { period: 'all' }));
  const results = cards.length ? el('div', { class: 'catalog' }, cards) : notice(message, '', page === 1 ? clear : null);
  setPage(ctx, 'Афиша', heading('Афиша', 'Выберите мероприятие, чтобы открыть схему мест.'),
    el('div', { class: 'filters' }, venueField, el('label', { class: 'check-filter' }, upcoming, 'Только предстоящие')),
    el('div', { class: 'screen-results' }, results,
      (page > 1 || rows.length > limit) && pager(page, rows.length > limit, next => go(listPath('events', { ...query, page: next })))));
}

function selectionBlock(seats) {
  if (!seats.length) return el('p', { class: 'muted' }, 'Пока ничего не выбрано.');
  return el('ul', { class: 'selection' }, seats.map(seat =>
    el('li', {}, el('span', {}, seatName(seat)), el('span', {}, price(seat.price)))));
}

const sum = seats => seats.reduce((total, seat) => total + Math.round(Number(seat.price) * 100), 0) / 100;
const totalLine = (amount, label = 'Итого') => el('div', { class: 'total' }, el('span', {}, label), el('strong', {}, price(amount)));
const catalogBack = () => ({ label: 'К афише', href: latestCatalog });
const seatBack = id => ({ label: 'К выбору мест', href: seatsPath(id) });

async function loadSeats(ctx, id) {
  const [event, map] = await Promise.all([
    get('events/' + id, undefined, ctx.signal),
    get(`events/${id}/seats`, undefined, ctx.signal),
  ]);
  return { event, map };
}

async function showSeats(ctx, id) {
  const { event, map } = await loadSeats(ctx, id);
  if (ctx.signal.aborted) return;
  const draft = getDraft(id);
  const removed = updateDraft(id, draft, map.seats);
  const past = isPast(event);
  const messages = el('div', { class: 'messages' },
    past ? notice('Мероприятие уже прошло. Оформление закрыто.') :
      removed ? notice('Часть мест стала недоступна. Выбор обновлён.', 'error') : null);
  const alert = el('div', { class: 'messages' });
  const selected = el('div', { 'aria-live': 'polite', class: 'stack' });
  const forward = button('К оформлению', () => go(checkoutPath(id)), { class: 'button block' });
  const summary = el('aside', { class: 'panel summary stack' }, el('h2', {}, 'Выбранные места'), selected, forward);
  const grid = el('div', { class: 'seat-map' });
  const byRow = Map.groupBy(map.seats, seat => seat.row_number);

  function paintSummary() {
    const list = selectedSeats(draft, map.seats);
    selected.replaceChildren(selectionBlock(list), totalLine(sum(list), 'Предварительно'));
    forward.disabled = past || list.length === 0;
  }

  for (const [number, chairs] of [...byRow].sort(([a], [b]) => a - b)) {
    const row = el('div', { class: 'seat-row', role: 'group', 'aria-label': 'Ряд ' + number },
      el('span', { class: 'row-label', 'aria-hidden': 'true' }, 'Ряд ' + number));
    row.style.setProperty('--seats', chairs.length);
    for (const seat of [...chairs].sort((a, b) => a.seat_number - b.seat_number)) {
      const unavailable = !seat.is_available || past;
      const detail = past ? 'Продажа закрыта' : seat.price == null ? 'Тариф не задан' : !seat.is_available ? 'Недоступно' :
        [seat.ticket_type_name ?? seat.seat_type, price(seat.price)].filter(Boolean).join(', ');
      const label = seatName(seat) + '. ' + detail;
      const control = el('button', {
        type: 'button', class: 'seat', title: label, 'aria-label': label,
        disabled: unavailable, 'aria-pressed': String(!unavailable && draft.seatIds.has(seat.seat_id)),
        onClick: () => {
          alert.replaceChildren();
          if (draft.seatIds.has(seat.seat_id)) draft.seatIds.delete(seat.seat_id);
          else if (draft.seatIds.size < maxSeats) draft.seatIds.add(seat.seat_id);
          else {
            alert.replaceChildren(notice('В одном заказе может быть не более 20 мест.', 'error'));
            return;
          }
          control.setAttribute('aria-pressed', String(draft.seatIds.has(seat.seat_id)));
          saveDraft(id, draft);
          paintSummary();
        },
      }, seat.seat_number);
      row.append(control);
    }
    grid.append(row);
  }

  const legend = el('div', { class: 'legend', 'aria-label': 'Обозначения' },
    [['', '', 'Свободно'], ['picked', '✓', 'Выбрано'], ['unavailable', '×', 'Недоступно']].map(([style, mark, text]) =>
      el('span', {}, el('i', { class: style, 'aria-hidden': 'true' }, mark), text)));
  const panel = el('section', { class: 'panel seat-panel stack' }, el('h2', {}, 'Схема мест'), alert,
    map.total ? [el('div', { class: 'stage' }, 'Сцена'),
      el('div', { class: 'seat-scroll', role: 'region', 'aria-label': 'Места по рядам', tabindex: '0' }, grid)] :
      notice('Для этого мероприятия места ещё не добавлены.'),
    map.total > 0 && legend,
    el('p', { class: 'seat-count' }, `Свободно ${past ? 0 : map.available} из ${map.total}`));

  paintSummary();
  setPage(ctx, event.name, heading(event.name, `${date(event.event_date)} · ${event.venue_name}`, catalogBack()),
    messages, el('div', { class: 'split' }, panel, summary));
}

async function runWrite(area, control, busyLabel, work) {
  if (writeInProgress) return;
  writeInProgress = true;
  const label = control.textContent;
  control.textContent = busyLabel;
  area.setAttribute('aria-busy', 'true');
  area.inert = true;
  header.inert = true;
  try { await work(); }
  finally {
    writeInProgress = false;
    area.inert = false;
    header.inert = false;
    area.removeAttribute('aria-busy');
    control.textContent = label;
    if (control.isConnected && !control.disabled && document.activeElement === document.body) control.focus();
  }
}

async function showCheckout(ctx, id) {
  const { event, map } = await loadSeats(ctx, id);
  if (ctx.signal.aborted) return;
  const draft = getDraft(id);
  const removed = updateDraft(id, draft, map.seats);
  let data = map;
  let customer;
  if (draft.customerId) {
    try { customer = await get('customers/' + draft.customerId, undefined, ctx.signal); }
    catch (error) {
      if (error.status !== 404) throw error;
      draft.customerId = null;
      saveDraft(id, draft);
    }
  }
  if (ctx.signal.aborted) return;

  const title = 'Оформление заказа';
  const messages = el('div', { class: 'messages' });
  const customerChoice = el('div', { 'aria-live': 'polite' });
  const ticketSummary = el('div', { class: 'stack', 'aria-live': 'polite' });
  const submit = button('Создать заказ', createOrder, { class: 'button block' });
  const search = customerSearch(ctx, setCustomer);
  const form = customerForm(ctx, setCustomer, (_form, control, busy, work) => runWrite(main, control, busy, work));

  function setCustomer(next, fromForm = false) {
    customer = next;
    draft.customerId = next?.customer_id ?? null;
    saveDraft(id, draft);
    paint();
    if (!fromForm) {
      if (next) customerChoice.querySelector('button')?.focus();
      else search.focus();
    }
  }

  function uncertainty() {
    const link = actionLink('Проверить заказы клиента', listPath('orders', { customer: draft.uncertainCustomerId }));
    const clear = button('Разрешить повторную отправку', async () => {
      if (!await confirmAction('Повторное оформление',
        'Убедитесь в списке заказов клиента, что предыдущая отправка не создала заказ.', 'Разрешить повтор')) return;
      draft.uncertainCustomerId = null;
      saveDraft(id, draft);
      messages.replaceChildren();
      paint();
      if (!submit.disabled) submit.focus();
    }, { style: 'secondary' });
    messages.replaceChildren(notice('Результат предыдущей отправки неизвестен. Проверьте заказы перед повторным оформлением.',
      'error', el('div', { class: 'stack' }, link, clear)));
  }

  function paint() {
    customerChoice.replaceChildren();
    if (customer) {
      customerChoice.append(el('div', { class: 'customer-choice' },
        el('strong', {}, customer.full_name, el('br'), customer.email),
        button('Сбросить', () => setCustomer(null), { style: 'secondary', 'aria-label': 'Сбросить выбранного клиента' })));
    }
    const list = selectedSeats(draft, data.seats);
    ticketSummary.replaceChildren(selectionBlock(list), totalLine(sum(list), 'Предварительно'));
    submit.disabled = !customer || !list.length || isPast(event) || !!draft.uncertainCustomerId;
  }

  async function createOrder() {
    const items = selectedSeats(draft, data.seats).map(seat => ({ event_id: id, seat_id: seat.seat_id }));
    if (submit.disabled || !items.length) return;
    if (isPast(event)) {
      messages.replaceChildren(notice('Мероприятие уже прошло. Оформление закрыто.', 'error'));
      paint();
      return;
    }

    messages.replaceChildren();
    await runWrite(main, submit, 'Создаём заказ…', async () => {
      draft.uncertainCustomerId = customer.customer_id;
      saveDraft(id, draft);
      try {
        const order = await post('orders', { customer_id: customer.customer_id, items });
        const orderId = positive(order?.order_id);
        if (!orderId) throw new Error('Сервер не вернул номер заказа.');
        drafts.delete(id);
        try { sessionStorage.removeItem('ticket-draft-' + id); } catch { /* Storage is optional. */ }
        recentOrder = orderId;
        location.hash = orderPath(orderId);
      } catch (error) {
        if (!error.status || error.status >= 500) {
          uncertainty();
        } else {
          draft.uncertainCustomerId = null;
          saveDraft(id, draft);
          let message = error.message;
          if (error.status === 409) {
            try {
              data = await get(`events/${id}/seats`, undefined, ctx.signal);
              const lost = updateDraft(id, draft, data.seats);
              if (lost) message += '. Список выбранных мест обновлён.';
            } catch {
              message += '. Обновите схему мест перед повтором.';
              draft.seatIds.clear();
              saveDraft(id, draft);
            }
          }
          messages.replaceChildren(notice(message, 'error', error.status === 409 ?
            actionLink('К выбору мест', seatsPath(id)) : null));
        }
        paint();
      }
    });
  }

  paint();
  if (draft.uncertainCustomerId) uncertainty();
  else if (isPast(event)) messages.append(notice('Мероприятие уже прошло. Оформление закрыто.', 'error'));
  else if (!draft.seatIds.size) messages.append(notice(removed ? 'Выбранные места стали недоступны.' : 'Сначала выберите места на схеме.', 'error'));
  else if (removed) messages.append(notice('Часть мест стала недоступна. Проверьте обновлённый выбор.', 'error'));
  setPage(ctx, title, heading(title, 'Проверьте места и выберите клиента.', seatBack(id)), messages,
    el('div', { class: 'split checkout' },
      el('section', { class: 'panel stack' }, el('h2', {}, 'Клиент'), search.container, customerChoice, form),
      el('aside', { class: 'panel summary stack' }, el('h2', {}, event.name), ticketSummary, submit)));
}

async function showOrders(ctx, params) {
  const state = params.get('status');
  const statusFilter = Object.hasOwn(orderStatuses, state) ? state : '';
  const customerId = positive(params.get('customer'));
  const page = Math.min(positive(params.get('page')) ?? 1, 99999);
  const limit = pageSizes.orders;
  const query = { status: statusFilter, customer: customerId, page };
  latestOrders = listPath('orders', query);
  const [orders, customer] = await Promise.all([
    get('orders', { customer_id: customerId, status: statusFilter, limit: limit + 1, offset: (page - 1) * limit }, ctx.signal),
    customerId ? get('customers/' + customerId, undefined, ctx.signal).catch(() => null) : null,
  ]);
  if (ctx.signal.aborted) return;
  const statusField = selectField('Статус заказа', [['', 'Все статусы'], ...Object.entries(orderStatuses)], statusFilter,
    value => go(listPath('orders', { ...query, status: value, page: 1 })));
  const findCustomer = customerSearch(ctx, item => go(listPath('orders', { ...query, customer: item.customer_id, page: 1 })));
  const currentCustomer = customer?.full_name ?? (customerId ? 'Клиент № ' + customerId : 'Все клиенты');
  const customerSummary = el('summary', {}, currentCustomer);
  const clientFilter = el('details', { class: 'details-filter' }, customerSummary,
    el('div', { class: 'panel stack filter-popover' }, findCustomer.container,
      customerId && actionLink('Показать всех клиентов', listPath('orders', { ...query, customer: null, page: 1 }))));
  clientFilter.addEventListener('toggle', () => { if (clientFilter.open) findCustomer.focus(); });
  clientFilter.addEventListener('keydown', event => {
    if (event.key === 'Escape' && clientFilter.open) {
      clientFilter.open = false;
      customerSummary.focus();
    }
  });

  const rows = orders.slice(0, limit).map(order => [
    el('a', { href: orderPath(order.order_id) }, '№ ' + order.order_id),
    date(order.order_date, true), '№ ' + order.customer_id, order.tickets_count, price(order.total),
    status('order', order.status),
  ]);
  const results = rows.length ? table(['Заказ', 'Дата создания', 'Клиент', 'Билетов', 'Сумма', 'Статус'], rows) :
    notice(page > 1 ? 'На этой странице нет заказов.' : 'Заказы по выбранным фильтрам не найдены.');
  setPage(ctx, 'Заказы', heading('Заказы', 'Найдите заказ и откройте его карточку.'),
    el('div', { class: 'filters' }, statusField, clientFilter),
    el('div', { class: 'screen-results' }, results,
      (page > 1 || orders.length > limit) && pager(page, orders.length > limit, next => go(listPath('orders', { ...query, page: next })))));
}

function showOrder(ctx, initial) {
  let order = initial;
  const id = order.order_id;
  const messages = el('div', { class: 'messages' });
  const content = el('div', { class: 'split' });
  const title = 'Заказ № ' + id;

  if (recentOrder === id) {
    messages.append(notice('Заказ создан. Места зарезервированы.', 'success'));
    recentOrder = null;
  }

  function operation(label, path, description, success, accept, danger, reload) {
    const control = button(label, async () => {
      if (!await confirmAction(label, description, accept, danger)) return;
      messages.replaceChildren();
      await runWrite(main, control, 'Выполняем…', async () => {
        try {
          const result = await post(path);
          if (reload) order = await get('orders/' + id, undefined, ctx.signal);
          else order = result;
          paint();
          messages.replaceChildren(notice(success, 'success'));
        } catch (error) {
          let refreshed = false;
          if (reload || !error.status || error.status >= 500 || error.status === 409) {
            try {
              order = await get('orders/' + id, undefined, ctx.signal);
              paint();
              refreshed = true;
            } catch { /* A manual reload can recover the current status. */ }
          }
          if ((reload || !error.status || error.status >= 500) && !refreshed) {
            content.querySelectorAll('button').forEach(action => { action.disabled = true; });
          }
          const text = refreshed ? error.message + ' Показано текущее состояние заказа.' : error.message;
          messages.replaceChildren(notice(text, 'error', button('Обновить заказ', route, { style: 'secondary' })));
        }
      });
      if (!ctx.signal.aborted && !control.isConnected) {
        messages.tabIndex = -1;
        messages.focus({ preventScroll: true });
      }
    }, { style: danger ? 'danger' : '' });
    return control;
  }

  function paint() {
    const tickets = order.tickets.map(ticket => {
      const cancel = (ticket.status === 'reserved' || ticket.status === 'sold') ?
        operation('Отменить билет', `tickets/${ticket.ticket_id}/cancel`,
          `${seatName(ticket)} освободится. Итоговая сумма заказа будет пересчитана.`,
          'Билет отменён.', 'Отменить билет', true, true) : null;
      if (cancel) cancel.setAttribute('aria-label', 'Отменить билет: ' + seatName(ticket));
      return el('li', {},
        el('div', { class: 'ticket-info' },
          el('h3', {}, ticket.event_name, ' · ', seatName(ticket).toLowerCase()),
          el('div', { class: 'ticket-meta' }, status('ticket', ticket.status),
            el('span', { class: 'muted' }, ticket.ticket_type_name), el('strong', {}, price(ticket.price)))),
        cancel);
    });
    const pay = order.status === 'new' && operation('Отметить оплату', `orders/${id}/pay`,
      `Заказ на сумму ${price(order.total)} будет отмечен как оплаченный. Билеты получат статус «Продан».`,
      'Оплата отмечена.', 'Отметить оплату', false, false);
    const cancel = ['new', 'paid'].includes(order.status) && operation('Отменить заказ', `orders/${id}/cancel`,
      'Все действующие билеты будут отменены, а места освободятся.',
      'Заказ отменён.', 'Отменить заказ', true, false);
    content.replaceChildren(
      el('section', { class: 'panel' }, el('h2', {}, 'Билеты'),
        tickets.length ? el('ul', { class: 'ticket-list' }, tickets) : notice('В заказе нет билетов.')),
      el('aside', { class: 'panel summary stack' }, el('div', {}, status('order', order.status)),
        totalLine(order.total), pay, cancel, actionLink('К списку заказов', latestOrders)));
  }

  paint();
  setPage(ctx, title, heading(title, `${order.customer_name ?? 'Клиент № ' + order.customer_id} · ${date(order.order_date, true)}`), messages, content);
}

window.addEventListener('hashchange', route);
route();



