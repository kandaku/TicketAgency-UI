export const venueField = { name: 'venue_id', label: 'Площадка', options: 'venues' };
export const eventField = { name: 'event_id', label: 'Мероприятие', options: 'events' };
const seatType = { name: 'seat_type', label: 'Тип места', maxLength: 50 };

export const tabs = {
  venues: {
    title: 'Площадки', id: 'venue_id',
    columns: { name: 'Название', address: 'Адрес', capacity: 'Вместимость', seat_map: 'Путь к схеме' },
    fields: [
      { name: 'name', label: 'Название', maxLength: 150 },
      { name: 'address', label: 'Адрес', maxLength: 255 },
      { name: 'capacity', label: 'Вместимость', type: 'number', min: 1 },
      { name: 'seat_map', label: 'Путь к схеме', maxLength: 255, optional: true },
    ],
  },
  seats: {
    title: 'Места', id: 'seat_id', lookup: 'venues',
    columns: { venue_id: 'Площадка', row_number: 'Ряд', seat_number: 'Место', seat_type: 'Тип' },
    fields: [
      { ...venueField, fixed: true },
      { name: 'row_number', label: 'Ряд', type: 'number', min: 1 },
      { name: 'seat_number', label: 'Номер места', type: 'number', min: 1 },
      seatType,
    ],
  },
  events: {
    title: 'Мероприятия', id: 'event_id', lookup: 'venues',
    columns: { name: 'Название', event_date: 'Дата', venue_id: 'Площадка' },
    fields: [
      { name: 'name', label: 'Название', maxLength: 200 },
      { name: 'event_date', label: 'Дата и время', type: 'datetime-local', step: 1 },
      venueField,
    ],
  },
  'ticket-types': {
    title: 'Типы билетов', id: 'ticket_type_id', lookup: 'events',
    columns: { event_id: 'Мероприятие', name: 'Название', seat_type: 'Тип места', price: 'Цена' },
    fields: [
      { ...eventField, fixed: true }, { ...seatType, fixed: true },
      { name: 'name', label: 'Название', maxLength: 100 },
      { name: 'price', label: 'Цена, ₽', type: 'number', min: 0, max: 99999999.99, step: 0.01 },
    ],
  },
  customers: {
    title: 'Клиенты', id: 'customer_id',
    columns: { full_name: 'ФИО', email: 'Email', phone: 'Телефон' },
    fields: [
      { name: 'full_name', label: 'ФИО', maxLength: 200 },
      { name: 'email', label: 'Email', type: 'email', maxLength: 150 },
      { name: 'phone', label: 'Телефон', type: 'tel', maxLength: 30, optional: true },
    ],
  },
  tickets: {
    title: 'Билеты', id: 'ticket_id', lookup: 'events',
    columns: { event_name: 'Мероприятие', place: 'Место', price: 'Цена', status: 'Статус', order_id: 'Заказ' },
  },
};

export const bulkFields = [
  venueField,
  { name: 'start_row', label: 'Первый ряд', type: 'number', min: 1 },
  { name: 'rows_count', label: 'Количество рядов', type: 'number', min: 1, max: 500 },
  { name: 'seats_per_row', label: 'Мест в ряду', type: 'number', min: 1, max: 500 },
  seatType,
];
