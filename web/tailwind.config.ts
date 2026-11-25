import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eefbf3',
          100: '#d6f5e1',
          500: '#17864b',
          600: '#116b3c',
          700: '#0d5530',
        },
      },
    },
  },
  plugins: [],
};

export default config;
