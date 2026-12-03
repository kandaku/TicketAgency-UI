import React from 'react';

export function ReferenceSelect({ field, options, value, required, disabled }) {
  return (
    <label>{field.label}
      <select name={field.name} defaultValue={value ?? ''} required={required} disabled={disabled}>
        <option value="">{required ? 'Выберите' : 'Все'}</option>
        {options.map(row => (
          <option value={row[field.name]} key={row[field.name]}>{row.name} · № {row[field.name]}</option>
        ))}
      </select>
    </label>
  );
}
