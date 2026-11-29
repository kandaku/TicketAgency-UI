export const byId = id => document.getElementById(id);
export const params = new URLSearchParams(location.search);
export const pageNumber = Math.max(1, Math.min(99999, parseInt(params.get('page'), 10) || 1));
const prices = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', minimumFractionDigits: 0 });
const dates = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });

export const statuses = {
  new: 'Новый', paid: 'Оплачен', cancelled: 'Отменён', reserved: 'Зарезервирован', sold: 'Продан',
};

export function time(value) {
  if (!value) return NaN;
  return Date.parse(/Z$|[+-]\d\d:?\d\d$/i.test(value) ? value : value + 'Z');
}

export const date = value => Number.isFinite(time(value)) ? dates.format(time(value)) : '—';
export const price = value => value == null ? '—' : prices.format(value);
export const seatName = seat => 'Ряд ' + seat.row_number + ', место ' + seat.seat_number;
export const total = seats => price(seats.reduce((sum, seat) => sum + Math.round(Number(seat.price) * 100), 0) / 100);

// Текст из API вставляется в HTML только после экранирования.
export function safe(value) {
  return String(value ?? '—').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

export function showPages(page, hasNext) {
  const pages = byId('pages');
  if (page === 1 && !hasNext) {
    pages.innerHTML = '';
    return;
  }
  const query = new URLSearchParams(params);
  query.set('page', page - 1);
  const back = page > 1 ? '<a class="button secondary" href="?' + safe(query) + '">Назад</a>' : '';
  query.set('page', page + 1);
  const forward = hasNext ? '<a class="button secondary" href="?' + safe(query) + '">Далее</a>' : '';
  pages.innerHTML = back + '<span>Страница ' + page + '</span>' + forward;
}

export function readDraft(id) {
  try {
    return JSON.parse(sessionStorage.getItem('ticket-draft-' + id)) || { seatIds: [] };
  } catch {
    return { seatIds: [] };
  }
}

export function saveDraft(id, draft) {
  sessionStorage.setItem('ticket-draft-' + id, JSON.stringify(draft));
}

// /venues возвращает названия колонок из базы.
export function venue(row) {
  return {
    venue_id: row.venue_id ?? row.id_Площадки ?? row.id_площадки,
    name: row.name ?? row.Название ?? row.название,
    address: row.address ?? row.Адрес ?? row.адрес,
    capacity: row.capacity ?? row.Вместимость ?? row.вместимость,
    seat_map: row.seat_map ?? row.Схема_Мест ?? row.схема_мест,
  };
}

