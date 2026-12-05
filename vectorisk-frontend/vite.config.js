import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // onnxruntime-web (Identificar vectores) carga su .wasm con import.meta.url: sin pre-empaquetar en dev
  optimizeDeps: { exclude: ['onnxruntime-web'] },
})
