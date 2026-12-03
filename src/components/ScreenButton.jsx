import React, { createContext, useContext } from 'react';

export const NavigationContext = createContext(null);
export const useNavigate = () => useContext(NavigationContext);

export function ScreenButton({ screen, params, className = 'text-button', children }) {
  const navigate = useNavigate();
  return <button type="button" className={className} onClick={() => navigate(screen, params)}>{children}</button>;
}
