const prices = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', minimumFractionDigits: 0 });
const dates = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });

export const statuses = {
  new: 'Новый', paid: 'Оплачен', cancelled: 'Отменён', reserved: 'Зарезервирован', sold: 'Продан',
};

export function time(value) {
  if (!value) return NaN;
  return Date.parse(/Z$|[+-]\d\d:?\d\d$/i.test(value) ? value : value + 'Z');
}

export function date(value) {
  const stamp = time(value);
  return Number.isFinite(stamp) ? dates.format(stamp) : '—';
}

export const price = value => value == null ? '—' : prices.format(value);
export const seatName = seat => 'Ряд ' + seat.row_number + ', место ' + seat.seat_number;
export const total = seats => price(seats.reduce((sum, seat) => sum + Math.round(Number(seat.price) * 100), 0) / 100);
