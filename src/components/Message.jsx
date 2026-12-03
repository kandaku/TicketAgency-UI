import React from 'react';

export function Message({ children }) {
  return <p className="message" role="status">{children}</p>;
}
