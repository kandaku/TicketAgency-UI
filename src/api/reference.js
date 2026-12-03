import { get } from './client.js';

// Площадки в учебном API могут содержать исходные названия колонок.
export function venue(row) {
  const seatMap = row.seat_map ?? row.Схема_Мест ?? row.схема_мест;
  return {
    venue_id: row.venue_id ?? row.id_Площадки ?? row.id_площадки,
    name: row.name ?? row.Название ?? row.название,
    address: row.address ?? row.Адрес ?? row.адрес,
    capacity: row.capacity ?? row.Вместимость ?? row.вместимость,
    seat_map: seatMap === 'null' ? null : seatMap,
  };
}


export async function getOptions(resource, signal) {
  if (!resource) return [];
  const rows = [];
  for (let offset = 0; ; offset += 200) {
    const part = await get('/' + resource, {
      query: { limit: 200, offset }, signal, error: 'Не удалось загрузить справочник.',
    });
    rows.push(...(resource === 'venues' ? part.map(venue) : part));
    if (part.length < 200) return rows;
  }
}
