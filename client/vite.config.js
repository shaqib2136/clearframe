import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  // This tells Vite not to mess with our WebAssembly AI files during local testing!
  optimizeDeps: {
    exclude: ['@imgly/background-removal']
  }
})