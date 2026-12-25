import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { dataPlugin } from './vite-plugin-data'

export default defineConfig({
  plugins: [react(), dataPlugin(resolve(import.meta.dirname, 'data'))],
  base: process.env.BASE_PATH ?? '/',
})
