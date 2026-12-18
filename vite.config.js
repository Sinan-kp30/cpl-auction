import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// appType 'spa' makes /display and /admin fall back to index.html in dev & preview.
export default defineConfig({ plugins: [react()], appType: 'spa' });
