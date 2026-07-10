/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        'mdc-navy': '#1A2E4A',
        'mdc-teal': '#2EC4B6',
        'mdc-gold': '#F4B400',
        'mdc-blue': '#0077B6',
        'mdc-blue-dark': '#005F8F',
        'mdc-light': '#F4F8FB',
      },
      fontFamily: {
        sans: ['"Segoe UI"', 'system-ui', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};