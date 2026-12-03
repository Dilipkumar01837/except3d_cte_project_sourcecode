import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}', '../../packages/ui/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        slate: {
          50: '#f6f8f6',
          100: '#e9efeb',
          200: '#d8e2dd',
          300: '#becdc6',
          400: '#a6b8ae',
          500: '#91a398',
          600: '#60736a',
          700: '#43554c',
          800: '#293931',
          900: '#192820',
          950: '#101b16',
        },
        cyan: {
          100: '#e5fff0',
          200: '#baf8d4',
          300: '#9aeabc',
          400: '#71dca1',
          500: '#41bd7b',
          600: '#20744b',
          700: '#185b3a',
        },
        brand: {
          50: '#eef9ff',
          500: '#41bd7b',
          900: '#0c4a6e',
        },
      },
    },
  },
  plugins: [],
} satisfies Config;
