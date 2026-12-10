/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#090D16',
          900: '#0F1522',
          800: '#151C2B',
          700: '#1C2536',
          600: '#253044',
        },
        clinical: {
          cyan: '#2DD4D4',
          cyanDim: '#1AA3A8',
          teal: '#34D9A3',
          amber: '#F5B84C',
          rose: '#F06B72',
          violet: '#A78BFA',
          blue: '#5B9BFA',
        },
      },
      fontFamily: {
        sans: [
          'DM Sans',
          'Plus Jakarta Sans',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
        mono: [
          'JetBrains Mono',
          'IBM Plex Mono',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'monospace',
        ],
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(45,212,212,0.25), 0 8px 30px rgba(0,0,0,0.35)',
        card: '0 1px 2px rgba(0,0,0,0.3), 0 8px 24px rgba(0,0,0,0.25)',
      },
    },
  },
  plugins: [],
};
