import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { cloudflare } from '@cloudflare/vite-plugin'
import path from 'path'

export default defineConfig(({ mode }) => {
  // Modes pick the Worker: the default builds from wrangler.jsonc (the id-less template
  // that the Deploy button and self-hosters use); `prod` and `prod-demo` build from
  // wrangler.prod.jsonc, the upstream instance's real ids. `demo` and `prod-demo` build
  // the public demo: the Cloudflare plugin reads CLOUDFLARE_ENV and uses env.demo.
  const demo = mode === 'demo' || mode === 'prod-demo'
  const upstream = mode === 'prod' || mode === 'prod-demo'
  if (demo) process.env.CLOUDFLARE_ENV = 'demo'

  return {
    resolve: {
      alias: { '@': path.resolve(__dirname, './src') },
    },
    plugins: [
      react(),
      // Runs worker/ (the /api routes) inside `vite dev` and `vite preview`, and builds it with the client.
      cloudflare({ viteEnvironment: { name: 'worker' }, configPath: upstream ? './wrangler.prod.jsonc' : './wrangler.jsonc' }),
      VitePWA({
        registerType: 'autoUpdate',
        // Cloudflare Access guards the whole site, and browsers fetch the manifest without
        // cookies unless asked to - so without this it gets Access's login page, not the icons.
        useCredentials: true,
        workbox: {
          // These must reach the network: answering them with the cached app shell would
          // hide Cloudflare Access's sign-in (via /api/login) and sign-out pages.
          navigateFallbackDenylist: [/^\/api\//, /^\/cdn-cgi\//],
        },
        manifest: {
          name: demo ? 'Worn demo' : 'Worn',
          short_name: demo ? 'Worn demo' : 'Worn',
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
  }
})
