// Локально читаем .env. Render публикует только API_URL в backend.env.
const local = location.hostname === '127.0.0.1' || location.hostname === 'localhost';
let response = await fetch(local ? '.env' : 'backend.env');
if (local && !response.ok) response = await fetch('backend.env');
const settings = await response.text();
const key = 'API_URL=';
const address = settings.split(/\r?\n/).find(line => line.startsWith(key))?.slice(key.length).trim();

if (!response.ok || !address) {
  const message = 'Укажите API_URL в файле настроек фронтенда.';
  document.getElementById('message').textContent = message;
  throw new Error(message);
}

export const API_URL = address.replace(/\/+$/, '');
