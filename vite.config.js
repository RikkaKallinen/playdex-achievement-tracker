import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// A new ID for every build, e.g. "1766251234567". It's baked into the app and also written to dist/version.json,
// so an open tab can compare the two and offer a refresh once a newer Playdex is online (see useNewVersion.js)
const buildId = String(Date.now())

function writeVersionFile() {
  return {
    name: 'playdex-version-file',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: buildId }) })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), writeVersionFile()],
  define: {
    __PLAYDEX_BUILD__: JSON.stringify(buildId),
  },
  server: {
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})
