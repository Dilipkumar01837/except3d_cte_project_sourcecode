import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}', '../../packages/ui/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        slate: {
          50: '#faf9fc',
          100: '#efeef4',
          200: '#e2dfe9',
          300: '#cbc7d5',
          400: '#b3aebf',
          500: '#9994a6',
          600: '#716c80',
          700: '#504b60',
          800: '#373344',
          900: '#292635',
          950: '#201d29',
        },
        cyan: {
          100: '#eeeaf7',
          200: '#e0daed',
          300: '#ccc4e0',
          400: '#b7accf',
          500: '#a095bb',
          600: '#776a91',
          700: '#605575',
        },
        amber: {
          100: '#f3edf8',
          200: '#e6ddef',
          300: '#d6c9e4',
          400: '#c5b3d9',
          500: '#b09ac7',
          600: '#826d99',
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
          base: '#201d29',
          surface: '#292635',
          elevated: '#363143',
          border: '#4c4559',
          strong: '#696075',
        },
        brand: {
          50: '#fffbeb',
          500: '#c5b3d9',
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
