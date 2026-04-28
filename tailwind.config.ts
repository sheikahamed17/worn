import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#0D0D0D',
        surface: '#161616',
        surface2: '#1E1E1E',
        border: '#2A2A2A',
        text1: '#F0EBE0',
        text2: '#7A7570',
        accent: '#C9A96E',
        'accent-bg': '#C9A96E1A',
        'accent-border': '#C9A96E33',
        danger: '#E05C5C',
        'danger-bg': '#E05C5C1A',
        'danger-border': '#E05C5C33',
        success: '#4CAF82',
        'success-bg': '#4CAF821A',
        'success-border': '#4CAF8233',
        warning: '#E8A030',
        'warning-bg': '#E8A0301A',
        'warning-border': '#E8A03033',
      },
      fontFamily: {
        display: ['Cormorant Garamond', 'serif'],
        body: ['DM Sans', 'sans-serif'],
      },
    },
  },
  plugins: [],
} satisfies Config
