import React from 'react';

export function Pagination({ page, hasNext, onChange }) {
  if (page === 1 && !hasNext) return null;
  return (
    <nav className="pages" aria-label="Страницы">
      {page > 1 && <button className="secondary" onClick={() => onChange(page - 1)}>Назад</button>}
      <span>Страница {page}</span>
      {hasNext && <button className="secondary" onClick={() => onChange(page + 1)}>Далее</button>}
    </nav>
  );
}
