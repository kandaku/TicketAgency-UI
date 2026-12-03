import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const { API_URL } = loadEnv(mode, import.meta.dirname, 'API_URL');
  return {
    define: { 'import.meta.env.API_URL': JSON.stringify(API_URL ?? '') },
  };
});
