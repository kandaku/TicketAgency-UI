import { API_URL } from './config.js';
import { byId, date, params, price, safe, seatName, statuses } from './common.js';

const id = Number(params.get('id'));
const message = byId('message');
const pay = byId('pay');
const cancel = byId('cancel');
const tickets = byId('tickets');
const panel = byId('order');

async function loadOrder() {
  if (!Number.isSafeInteger(id) || id < 1) throw new Error('Не указан номер заказа.');
  const response = await fetch(API_URL + '/orders/' + id);
  if (!response.ok) throw new Error(response.status === 404 ? 'Заказ не найден.' : 'Не удалось загрузить заказ.');
  return response.json();
}

function showOrder(order) {
  if (panel.hidden) {
    byId('order-title').textContent = 'Заказ № ' + order.order_id;
    byId('order-info').textContent = order.customer_name + ' · ' + date(order.order_date);
    panel.hidden = false;
  }
  byId('status').textContent = statuses[order.status];
  byId('total').textContent = price(order.total);
  pay.hidden = order.status !== 'new';
  cancel.hidden = !['new', 'paid'].includes(order.status);
  tickets.innerHTML = order.tickets.map(ticket => `
    <article class="ticket">
      <h3>${safe(ticket.event_name)} · ${safe(seatName(ticket))}</h3>
      <p>${safe(statuses[ticket.status])} · ${price(ticket.price)}</p>
      ${ticket.status === 'cancelled' ? '' :
        `<button type="button" class="danger" data-ticket="${Number(ticket.ticket_id)}">Отменить билет</button>`}
    </article>`).join('');
}

async function change(path, question, success) {
  if (panel.inert || !confirm(question)) return;
  panel.inert = true;
  message.textContent = 'Выполняем…';
  let result;
  try {
    const response = await fetch(API_URL + path, { method: 'POST' });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.error || 'Не удалось изменить заказ.');
    result = data;
    message.textContent = success;
  } catch (error) {
    message.textContent = error.message;
  }
  try {
    showOrder(Array.isArray(result?.tickets) ? result : await loadOrder());
    panel.inert = false;
  } catch (error) {
    message.textContent += ' Обновите страницу, чтобы проверить состояние заказа.';
  }
}

panel.onclick = event => {
  const button = event.target.closest('button');
  if (button?.dataset.action === 'pay') {
    change('/orders/' + id + '/pay', 'Отметить заказ оплаченным?', 'Оплата отмечена.');
  } else if (button?.dataset.action === 'cancel') {
    change('/orders/' + id + '/cancel', 'Отменить заказ и освободить места?', 'Заказ отменён.');
  } else if (button?.dataset.ticket) {
    change('/tickets/' + Number(button.dataset.ticket) + '/cancel', 'Отменить этот билет?', 'Билет отменён.');
  }
};

loadOrder().then(order => {
  showOrder(order);
  if (params.get('created') === 'true') message.textContent = 'Заказ создан. Места зарезервированы.';
}).catch(error => { message.textContent = error.message; });

