import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const certPath = path.join(__dirname, '.certs', 'gpi-dev-cert.pem');
const keyPath = path.join(__dirname, '.certs', 'gpi-dev-key.pem');
const hasCustomCerts = fs.existsSync(certPath) && fs.existsSync(keyPath);
const disableHttps = process.env.VITE_HTTPS === 'false';

let httpsConfig = false;
if (!disableHttps) {
  if (hasCustomCerts) {
    httpsConfig = {
      cert: fs.readFileSync(certPath),
      key: fs.readFileSync(keyPath),
    };
  } else if (process.env.VITE_HTTPS === 'true') {
    httpsConfig = true;
  }
}

export default defineConfig({
  plugins: httpsConfig === true ? [react(), basicSsl()] : [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    https: httpsConfig || undefined,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/ws': {
        target: 'ws://127.0.0.1:8000',
        ws: true,
      },
    },
  },
});
