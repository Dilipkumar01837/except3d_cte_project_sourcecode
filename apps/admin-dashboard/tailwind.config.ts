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
        brand: {
          50: '#eef9ff',
          500: '#a095bb',
          900: '#0c4a6e',
        },
      },
    },
  },
  plugins: [],
} satisfies Config;
