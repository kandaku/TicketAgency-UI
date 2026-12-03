import React from 'react';
import { seatName, price, total } from '../lib/format.js';

export function Selection({ seats, empty = 'Места не выбраны.' }) {
  return (
    <>
      <ul>
        {seats.length ? seats.map(seat => <li key={seat.seat_id}>{seatName(seat)} — {price(seat.price)}</li>) : <li>{empty}</li>}
      </ul>
      <p>Предварительно <strong>{total(seats)}</strong></p>
    </>
  );
}
