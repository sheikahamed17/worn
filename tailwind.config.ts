import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Label white, print black. Everything else is a photo or a swatch.
        paper: '#FBFBF9',
        ink: '#111111',
        ink2: '#555555',
        // Behind a photo while it loads, and the fill of skeletons and empty bars.
        tint: '#E9E9E6',
        // The stitch red: the add button, the band, needs-wash, and destructive actions. Nothing else.
        red: '#B3122A',
        // Stand-ins for an item with no photo, picked by src/lib/swatch.ts from the item's colour words.
        swatch: {
          black: '#1A1A1A',
          charcoal: '#3A3D42',
          grey: '#8E9196',
          white: '#F1F1EE',
          cream: '#E9DFC8',
          beige: '#CDB99A',
          khaki: '#A8946A',
          brown: '#6B4A32',
          navy: '#1F2A44',
          blue: '#3B5F8A',
          sky: '#A9C4DE',
          teal: '#1F6F72',
          green: '#2F6B45',
          olive: '#5D6238',
          mint: '#A8D5BA',
          yellow: '#E2C044',
          mustard: '#B8892B',
          orange: '#D2691E',
          coral: '#E8735F',
          red: '#A61E2B',
          maroon: '#5E1A26',
          pink: '#E3A3B4',
          purple: '#5B3F7A',
          lavender: '#B7A8D6',
        },
      },
      fontFamily: {
        display: ['"Bodoni Moda"', 'Didot', 'serif'],
        body: ['"Archivo Narrow"', 'Arial Narrow', 'sans-serif'],
      },
    },
  },
  plugins: [],
} satisfies Config
