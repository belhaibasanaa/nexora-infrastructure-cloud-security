
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        rewrite: (path) => {
          if (path.startsWith('/api/auth/')) {
            return path
          }

          return path.replace(/^\/api/, '')
        },
      },
    },
  },
})
