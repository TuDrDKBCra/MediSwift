/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['selector', '[data-theme="dark"]'],
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // Variables CSS para que los presets de Apariencia cambien la UI real
        'mdc-navy': 'var(--mdc-navy)',
        'mdc-teal': 'var(--mdc-teal)',
        'mdc-gold': 'var(--mdc-gold)',
        'mdc-blue': 'var(--mdc-blue)',
        'mdc-blue-dark': 'var(--mdc-blue-dark)',
        'mdc-light': 'var(--mdc-light)',
        'his-content': 'var(--his-content)',
        'his-surface': 'var(--his-surface)',
        'his-panel-header': 'var(--his-panel-header)',
      },
      fontFamily: {
        sans: ['var(--app-font)', '"Segoe UI"', 'system-ui', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
