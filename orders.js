import { API_URL } from './config.js';
import { byId, date, pageNumber, params, price, safe, showPages, statuses } from './common.js';

const filters = byId('filters');
const message = byId('message');
filters.elements.customer_id.value = params.get('customer_id') || '';
filters.elements.status.value = params.get('status') || '';

async function loadOrders() {
  const query = new URLSearchParams(new FormData(filters));
  try {
    const response = await fetch(API_URL + '/orders?' + query + '&limit=16&offset=' + (pageNumber - 1) * 15);
    if (!response.ok) throw new Error('Не удалось загрузить заказы.');
    const orders = await response.json();
    byId('orders').innerHTML = orders.slice(0, 15).map(order => `
      <tr>
        <td><a href="order.html?id=${Number(order.order_id)}">№ ${safe(order.order_id)}</a></td>
        <td>${date(order.order_date)}</td><td>${safe(order.customer_id)}</td>
        <td>${safe(order.tickets_count)}</td><td>${price(order.total)}</td>
        <td>${safe(statuses[order.status])}</td>
      </tr>`).join('');
    message.textContent = orders.length ? '' : 'Заказы не найдены.';
    showPages(pageNumber, orders.length > 15);
  } catch (error) {
    message.textContent = error.message;
  }
}

loadOrders();

