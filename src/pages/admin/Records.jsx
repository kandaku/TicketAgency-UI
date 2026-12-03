import React, { useEffect, useState } from 'react';
import { get, mutate } from '../../api/client.js';
import { getOptions, venue } from '../../api/reference.js';
import { Message } from '../../components/Message.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { useListFilters } from '../../hooks/useListFilters.js';
import { Filters } from './Filters.jsx';
import { Editor } from './Editor.jsx';
import { RecordsTable } from './RecordsTable.jsx';

async function getRows(tab, filters, page, signal) {
  const rows = await get('/' + tab, {
    query: { ...filters, limit: 21, offset: (page - 1) * 20 },
    signal, error: 'Не удалось загрузить записи.',
  });
  if (!rows.length && page > 1) return { page: 1, rows: [] };
  return { page, rows: tab === 'venues' ? rows.map(venue) : rows };
}

export function Records({ tab, section }) {
  const { filters, page, setPage, applyFilters } = useListFilters();
  const [list, setList] = useState({ rows: [], page: 1 });
  const [options, setOptions] = useState(null);
  const [optionsError, setOptionsError] = useState('');
  const [entry, setEntry] = useState(null);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState('Загружаем данные…');
  const [editorMessage, setEditorMessage] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    async function loadOptions() {
      try {
        const rows = await getOptions(section.lookup, controller.signal);
        if (!controller.signal.aborted) setOptions(rows);
      } catch (error) {
        if (!controller.signal.aborted) setOptionsError(error.message);
      }
    }

    loadOptions();
    return () => controller.abort();
  }, [section.lookup]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadRecords() {
      setReady(false);
      setMessage('Загружаем данные…');
      try {
        const data = await getRows(tab, filters, page, controller.signal);
        if (controller.signal.aborted) return;
        if (data.page !== page) {
          setPage(data.page);
          return;
        }
        setList(data);
        setReady(true);
        setMessage(data.rows.length ? '' : 'Записи не найдены.');
      } catch (error) {
        if (!controller.signal.aborted) setMessage(error.message);
      }
    }

    loadRecords();
    return () => controller.abort();
  }, [tab, filters, page, setPage]);

  async function open(mode, id) {
    if (busy) return;
    setEditorMessage('');
    if (!id) {
      setEntry({ mode, row: { ...filters, start_row: 1 } });
      return;
    }
    setBusy(true);
    try {
      const row = await get('/' + tab + '/' + id, {
        error: 'Не удалось загрузить запись.', notFound: 'Запись не найдена.',
      });
      setEntry({ mode, row: tab === 'venues' ? venue(row) : row });
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function save(submit, fields) {
    submit.preventDefault();
    if (busy) return;
    const values = new FormData(submit.currentTarget);
    const data = {};
    for (const field of fields) {
      const raw = values.get(field.name);
      if (raw === null) continue;
      const value = raw.trim();
      if (!value && !field.optional) {
        setEditorMessage('Заполните поле «' + field.label + '».');
        return;
      }
      data[field.name] = !value ? null : field.type === 'number' || field.options ? Number(value) : value;
    }

    const id = entry.mode === 'edit' ? entry.row[section.id] : null;
    const path = entry.mode === 'bulk' ? '/seats/bulk' : '/' + tab + (id ? '/' + id : '');
    setBusy(true);
    setEditorMessage('Сохраняем…');
    try {
      const result = await mutate(path, id ? 'PUT' : 'POST', data, 'Не удалось сохранить запись.');
      const note = entry.mode === 'bulk' && result?.created != null ? 'Добавлено мест: ' + result.created + '.' :
        id ? 'Изменения сохранены.' : 'Запись добавлена.';
      setEntry(null);
      await refresh(id ? list.page : 1, note);
    } catch (error) {
      setEditorMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function refresh(page, note) {
    try {
      const data = await getRows(tab, filters, page);
      setPage(data.page);
      setList(data);
      setMessage(note);
    } catch {
      setMessage(note + ' Обновите страницу, чтобы увидеть актуальный список.');
    }
  }

  async function remove(id) {
    const ticket = tab === 'tickets';
    if (busy || !confirm(ticket ? 'Отменить билет № ' + id + '?' : 'Удалить запись № ' + id + '?')) return;
    setBusy(true);
    try {
      const path = ticket ? '/tickets/' + id + '/cancel' : '/' + tab + '/' + id;
      await mutate(path, ticket ? 'POST' : 'DELETE', null, 'Не удалось выполнить операцию.');
      await refresh(list.page, ticket ? 'Билет отменён.' : 'Запись удалена.');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  const canEdit = ready && options !== null && !busy;

  return (
    <>
      <Message>{message}</Message>
      <Message>{optionsError}</Message>
      <div className="toolbar">
        <h2>{section.title}</h2>
        <div className="actions">
          {section.fields && <button type="button" disabled={!canEdit} onClick={() => open('add')}>Добавить</button>}
          {tab === 'seats' && <button type="button" className="secondary" disabled={!canEdit}
            onClick={() => open('bulk')}>Добавить ряды</button>}
        </div>
      </div>
      {tab === 'ticket-types' && <p className="muted">Укажите тот же тип места, что и в справочнике «Места».</p>}
      {canEdit && <Filters tab={tab} section={section} filters={filters} options={options} onSubmit={applyFilters} />}
      <RecordsTable tab={tab} section={section} options={options ?? []} rows={list.rows.slice(0, 20)}
        busy={!canEdit} open={open} remove={remove} />
      {ready && !busy && <Pagination page={list.page} hasNext={list.rows.length > 20} onChange={setPage} />}
      {entry && <Editor tab={tab} section={section} entry={entry} options={options}
        close={() => setEntry(null)} save={save} busy={busy} message={editorMessage} />}
    </>
  );
}
