import React, { useState } from 'react';
import { get } from '../api/client.js';
import { Message } from './Message.jsx';

export function CustomerSearch({ disabled, onSelect }) {
  const [customers, setCustomers] = useState([]);
  const [chosenResult, setChosenResult] = useState('');
  const [searchMessage, setSearchMessage] = useState('');
  const [searching, setSearching] = useState(false);

  async function searchCustomers(submit) {
    submit.preventDefault();
    const query = new URLSearchParams(new FormData(submit.currentTarget));
    setSearching(true);
    setCustomers([]);
    setChosenResult('');
    setSearchMessage('Ищем…');
    try {
      query.set('limit', 21);
      const rows = await get('/customers', { query, error: 'Не удалось загрузить клиентов.' });
      setCustomers(rows.slice(0, 20));
      setSearchMessage(!rows.length ? 'Клиенты не найдены.' : rows.length > 20 ? 'Уточните запрос, чтобы сузить список.' : '');
    } catch (error) {
      setSearchMessage(error.message);
    } finally {
      setSearching(false);
    }
  }

  return (
    <>
      <form className="filters" onSubmit={searchCustomers}>
        <label>Поиск по ФИО или email<input type="search" name="search" required /></label>
        <button disabled={searching || disabled}>Найти</button>
      </form>
      <Message>{searchMessage}</Message>
      {customers.length > 0 && (
        <label>Результаты поиска
          <select value={chosenResult} disabled={disabled} onChange={event => {
            const value = event.target.value;
            setChosenResult(value);
            if (value) onSelect(customers.find(person => String(person.customer_id) === value));
          }}>
            <option value="">Выберите клиента</option>
            {customers.map(person => <option key={person.customer_id} value={person.customer_id}>{person.full_name} · {person.email}</option>)}
          </select>
        </label>
      )}
    </>
  );
}
