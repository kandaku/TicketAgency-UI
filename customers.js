import { get, post } from './api.js';
import { button, el, notice, pager } from './ui.js';

const pageSize = 8;

export function customerSearch(ctx, onSelect) {
  const input = el('input', { type: 'search', placeholder: 'ФИО или email', autocomplete: 'off', maxlength: '200' });
  const results = el('div', { 'aria-label': 'Результаты поиска клиентов' });
  const container = el('div', { class: 'stack' }, el('label', { class: 'field' }, 'Поиск по ФИО или email', input), results);
  let controller;
  let timer;
  ctx.signal.addEventListener('abort', () => {
    clearTimeout(timer);
    controller?.abort();
  }, { once: true });

  async function search(page = 1) {
    controller?.abort();
    const term = input.value.trim();
    if (!term) {
      results.replaceChildren();
      return;
    }
    controller = new AbortController();
    const { signal } = controller;
    results.replaceChildren(el('p', { class: 'loading', role: 'status' }, 'Ищем клиентов…'));
    try {
      const rows = await get('customers', { search: term, limit: pageSize + 1, offset: (page - 1) * pageSize }, signal);
      if (signal.aborted) return;
      if (!rows.length) {
        results.replaceChildren(notice('Клиенты не найдены.'));
        return;
      }
      const options = rows.slice(0, pageSize).map(customer =>
        el('li', {}, el('button', { type: 'button', class: 'customer-option', onClick: () => {
          clearTimeout(timer);
          input.value = '';
          results.replaceChildren();
          onSelect(customer);
        } }, el('strong', {}, customer.full_name), el('small', {}, customer.email))));
      results.replaceChildren(el('ul', { class: 'customer-results' }, options));
      if (page > 1 || rows.length > pageSize) results.append(pager(page, rows.length > pageSize, search));
    } catch (error) {
      if (!signal.aborted) results.replaceChildren(notice(error.message, 'error', button('Повторить', () => search(page), { style: 'secondary' })));
    }
  }

  input.addEventListener('input', () => {
    clearTimeout(timer);
    controller?.abort();
    results.replaceChildren();
    if (input.value.trim()) timer = setTimeout(() => search(), 240);
  });
  return { container, focus: () => input.focus() };
}

export function customerForm(ctx, onSelect, runWrite) {
  const state = el('div', { class: 'messages' });
  const fields = new Map();
  const entries = [
    ['full_name', 'ФИО *', 'text', 200, 'name'],
    ['email', 'Email *', 'email', 150, 'email'],
    ['phone', 'Телефон', 'tel', 30, 'tel'],
  ];

  function setError(name, text) {
    const field = fields.get(name);
    if (!field) return;
    field.error.textContent = text;
    field.error.hidden = !text;
    if (text) field.input.setAttribute('aria-invalid', 'true');
    else field.input.removeAttribute('aria-invalid');
  }

  const inputs = entries.map(([name, title, type, max, autocomplete]) => {
    const error = el('span', { class: 'field-error', id: `customer-${name}-error`, hidden: true });
    const input = el('input', {
      name, type, maxlength: max, autocomplete, required: name !== 'phone', 'aria-describedby': error.id,
    });
    fields.set(name, { input, error });
    input.addEventListener('input', () => setError(name, ''));
    return el('label', { class: 'field' }, title, input, error);
  });

  const submit = el('button', { type: 'submit', class: 'button secondary form-actions' }, 'Добавить клиента');
  const form = el('form', { class: 'stack customer-form' }, el('h2', {}, 'Новый клиент'),
    el('div', { class: 'form-fields' }, inputs), state, submit);

  form.addEventListener('submit', event => {
    event.preventDefault();
    state.replaceChildren();
    for (const name of fields.keys()) setError(name, '');
    const data = Object.fromEntries([...new FormData(form)].map(([name, value]) => [name, value.trim()]));
    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email);
    if (!data.full_name || !emailValid) {
      if (!data.full_name) setError('full_name', 'Введите ФИО.');
      if (!emailValid) setError('email', 'Введите корректный адрес электронной почты.');
      form.querySelector('[aria-invalid="true"]').focus();
      return;
    }

    runWrite(form, submit, 'Добавляем…', async () => {
      try {
        const customer = await post('customers', { ...data, phone: data.phone || null });
        if (ctx.signal.aborted) return;
        form.reset();
        state.replaceChildren(notice('Клиент добавлен и выбран.', 'success'));
        onSelect(customer, true);
      } catch (error) {
        if (ctx.signal.aborted) return;
        for (const detail of error.details ?? []) {
          if (detail?.field && detail.message) setError(detail.field, detail.message);
        }
        if (error.status === 409) setError('email', 'Найдите существующего клиента по этому email.');
        const uncertain = !error.status || error.status >= 500;
        state.replaceChildren(notice(uncertain ? error.message + ' Проверьте поиск по email перед повторной отправкой.' : error.message, 'error'));
      }
    });
  });
  return form;
}

