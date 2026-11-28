import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Chaque préfixe /api/* est routé vers son microservice local.
// Si VITE_GATEWAY est défini, tout passe par cette passerelle.
const gateway = process.env.VITE_GATEWAY
const direct = {
  '/api/auth': 'http://localhost:8001',
  '/api/learning': 'http://localhost:8002',
  '/media': 'http://localhost:8002',
  '/api/ai': { target: 'http://localhost:8003', timeout: 300000, proxyTimeout: 300000 },
  '/api/quiz': { target: 'http://localhost:8004', timeout: 300000, proxyTimeout: 300000 },
  '/api/reco': 'http://localhost:8005',
  '/api/analytics': 'http://localhost:8006',
}

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: gateway ? { '/api': gateway, '/media': gateway } : direct,
  },
  test: { environment: 'node' },
})
