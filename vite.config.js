import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Under utvikling videresender Vite API-kall til Express med en fast lokal klientadresse.
  server: {
  proxy: {
    '/api': {
      target: 'http://127.0.0.1:3000',
      headers: { 'X-Client-IP': '127.0.0.1' },
    },
  },
},
})
