/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        primary: { 50: '#eff6ff', 100: '#dbeafe', 200: '#bfdbfe', 500: '#3b82f6', 600: '#2563eb', 700: '#1d4ed8' },
        secondary: { 50: '#f5f1ff', 100: '#ece5ff', 200: '#d9ccff', 500: '#7c5ce0', 600: '#6d4ad6', 700: '#5b3bbd' },
        ink: { DEFAULT: '#1f1b3a', soft: '#5c5878', mute: '#8b88a3' },
        surface: '#f7f8fc',
      },
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'] },
      boxShadow: { card: '0 1px 2px rgba(31,27,58,.04), 0 4px 16px rgba(31,27,58,.05)' },
      keyframes: {
        fadeUp: { '0%': { opacity: 0, transform: 'translateY(6px)' }, '100%': { opacity: 1, transform: 'none' } },
      },
      animation: { 'fade-up': 'fadeUp .3s ease-out both' },
    },
  },
  plugins: [],
}
