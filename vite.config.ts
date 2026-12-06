import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  server: { port: 3030, strictPort: true, host: true },
  preview: { port: 3030, strictPort: true, host: true },
})
