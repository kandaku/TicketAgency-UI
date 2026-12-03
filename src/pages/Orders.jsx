import React from 'react';
import { date, price, statuses } from '../lib/format.js';
import { useList } from '../hooks/useList.js';
import { useListFilters } from '../hooks/useListFilters.js';
import { Pagination } from '../components/Pagination.jsx';
import { ScreenButton } from '../components/ScreenButton.jsx';
import { Message } from '../components/Message.jsx';

export default function Orders({ customerId = '' }) {
  const { filters, page, setPage, applyFilters } = useListFilters({ status: '', customer_id: customerId });
  const { rows: orders, hasNext, loading, error } = useList('/orders', filters, page, 15, 'Не удалось загрузить заказы.');

  return (
    <>
      <h1>Заказы</h1>
      <form className="filters" onSubmit={applyFilters}>
        <label>Статус заказа
          <select name="status" defaultValue={filters.status}>
            <option value="">Все статусы</option>
            <option value="new">Новый</option>
            <option value="paid">Оплачен</option>
            <option value="cancelled">Отменён</option>
          </select>
        </label>
        <label>Номер клиента<input name="customer_id" type="number" min="1" defaultValue={filters.customer_id} /></label>
        <button>Применить</button>
      </form>
      <p className="muted">Номер клиента можно найти в разделе <ScreenButton screen="admin" params={{ initialTab: 'customers' }}>«Клиенты»</ScreenButton>.</p>
      <Message>{loading ? 'Загружаем заказы…' : error || (!orders.length && 'Заказы не найдены.')}</Message>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Заказ</th><th>Дата</th><th>Клиент</th><th>Билетов</th><th>Сумма</th><th>Статус</th></tr></thead>
          <tbody>
            {orders.map(order => (
              <tr key={order.order_id}>
                <td><ScreenButton screen="order" params={{ id: order.order_id }}>№ {order.order_id}</ScreenButton></td>
                <td>{date(order.order_date)}</td><td>{order.customer_id}</td>
                <td>{order.tickets_count}</td><td>{price(order.total)}</td><td>{statuses[order.status] ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={page} hasNext={hasNext} onChange={setPage} />
    </>
  );
}
