import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.2', port: 5179, strictPort: true,
    proxy: { '/api': { target: 'http://127.0.0.1:3109', configure(proxy) {
      proxy.on('proxyReq', (request) => request.setHeader('origin', 'http://localhost:5173'));
    } } },
  },
});
