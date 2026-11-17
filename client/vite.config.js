/* global process */
import { defineConfig, loadEnv } from 'vite'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
// VITE_DEMO_MODE=true builds the test site without Clerk or a backend: demo sign-in and an in-browser API.
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env }
  const demo = env.VITE_DEMO_MODE === 'true'
  return {
    plugins: [
      react(),
      tailwindcss(),
    ],
    resolve: demo ? { alias: { '@clerk/clerk-react': fileURLToPath(new URL('./src/demo/clerkShim.jsx', import.meta.url)) } } : {},
    server: {
      proxy: {
        '/api/': {
          target: 'http://localhost:5000', // <<-- IMPORTANT: Change this to your backend port
          changeOrigin: true,
          secure: false,
        },
      }
    }
  }
})
