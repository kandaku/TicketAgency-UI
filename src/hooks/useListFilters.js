import { useState } from 'react';

export function useListFilters(initialFilters = {}) {
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);

  function applyFilters(event) {
    event.preventDefault();
    setFilters(Object.fromEntries(new FormData(event.currentTarget)));
    setPage(1);
  }

  return { filters, page, setPage, applyFilters };
}
