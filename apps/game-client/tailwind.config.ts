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
        amber: {
          100: '#f4ffd8',
          200: '#e3ffab',
          300: '#d5fb92',
          400: '#c3ef76',
          500: '#acd45b',
          600: '#607c29',
        },
        violet: {
          100: '#f3ebff',
          200: '#e2d4fe',
          300: '#d1baff',
          400: '#b498ea',
          500: '#9476cc',
          600: '#7654b0',
        },
        ink: {
          base: '#101b16',
          surface: '#192820',
          elevated: '#24392d',
          border: '#354b3e',
          strong: '#526c5b',
        },
        brand: {
          50: '#fffbeb',
          500: '#c3ef76',
          900: '#78350F',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Geist Mono', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
} satisfies Config;
