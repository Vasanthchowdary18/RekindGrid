import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    fs: { strict: true, deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/data/**', '**/.cache/**'] },
    host: '127.0.0.1', port: 5173, strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:8080' }
  }
})
