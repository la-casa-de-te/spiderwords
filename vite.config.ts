import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const sample = mode === 'sample'
  return {
    base: './',
    publicDir: sample ? false : 'public',
    build: { outDir: sample ? 'dist-sample' : 'dist' },
    define: { __SAMPLE_DICTIONARY__: JSON.stringify(sample) },
    plugins: [react(), tailwindcss()],
  }
})
