/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0a0a0a',
        panel: '#0b0f19',
        card: '#111726',
        line: '#1f2937',
        emerald: { glow: '#00ff88' },
        electric: { blue: '#4f8cff' },
        grape: { 500: '#a855f7' },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 25px rgba(0,255,136,0.30)',
        'glow-blue': '0 0 25px rgba(79,140,255,0.30)',
      },
    },
  },
  plugins: [],
};
