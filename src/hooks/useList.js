import { useEffect, useState } from 'react';
import { get } from '../api/client.js';

export function useList(path, filters, page, pageSize, errorMessage) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    async function loadRows() {
      setLoading(true);
      setRows([]);
      setError('');
      try {
        const data = await get(path, {
          query: { ...filters, limit: pageSize + 1, offset: (page - 1) * pageSize },
          signal: controller.signal,
          error: errorMessage,
        });
        if (!controller.signal.aborted) setRows(data);
      } catch (error) {
        if (!controller.signal.aborted) setError(error.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadRows();
    return () => controller.abort();
  }, [path, filters, page, pageSize, errorMessage]);

  return { rows: rows.slice(0, pageSize), hasNext: rows.length > pageSize, loading, error };
}
