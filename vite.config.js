import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: { // Customize Vite's local development server.
  proxy: { // Forward API requests during frontend development.
    '/api': { // Match all requests beginning with the API path.
      target: 'http://127.0.0.1:3000', // Forward those requests to the locally running Express server.
      headers: { 'X-Client-IP': '127.0.0.1' }, // Send a local client address so Vite does not forward a user-supplied support address.
    }, // End the API proxy entry.
  }, // Close the proxy map.
}, // Close the local server settings.
})
