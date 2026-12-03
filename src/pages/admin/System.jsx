import React, { useState } from 'react';
import { API_URL, get } from '../../api/client.js';
import { Message } from '../../components/Message.jsx';

export function System() {
  const [message, setMessage] = useState('');
  async function check() {
    setMessage('Проверяем API…');
    try {
      const health = await get('/health', { error: 'API или база данных недоступны.' });
      setMessage(health.database === 'connected' ? 'API отвечает. База данных подключена.' : 'База данных недоступна.');
    } catch (error) {
      setMessage(error.message);
    }
  }
  return (
    <section>
      <Message>{message}</Message>
      <h2>Сервис</h2>
      <div className="actions">
        <button type="button" onClick={check}>Проверить API</button>
        <a className="button secondary" href={API_URL + '/api-docs/'}>Swagger</a>
        <a className="button secondary" href={API_URL + '/api-docs.json'}>OpenAPI JSON</a>
      </div>
    </section>
  );
}
