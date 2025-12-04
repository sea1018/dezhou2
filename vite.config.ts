import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Load env file based on `mode` in the current directory.
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react()],
    define: {
      // Safely inject ONLY the API Key. 
      // Do NOT define 'process.env': {} as it breaks React's NODE_ENV check in production.
      'process.env.API_KEY': JSON.stringify(env.API_KEY),
    }
  };
});