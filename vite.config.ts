import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { cloudflare } from '@cloudflare/vite-plugin'
import path from 'path'

export default defineConfig({
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  plugins: [
    react(),
    // Runs worker/ (the /api routes) inside `vite dev` and `vite preview`, and builds it with the client.
    cloudflare({ viteEnvironment: { name: 'worker' } }),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        // These must reach the network: answering them with the cached app shell would
        // hide Cloudflare Access's sign-in (via /api/login) and sign-out pages.
        navigateFallbackDenylist: [/^\/api\//, /^\/cdn-cgi\//],
      },
      manifest: {
        name: 'Worn',
        short_name: 'Worn',
        description: 'Your wardrobe, remembered.',
        theme_color: '#FBFBF9',
        background_color: '#FBFBF9',
        display: 'standalone',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
})
