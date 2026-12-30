/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        desk: '#F4F1EA',
        sheet: '#FFFFFF',
        inset: '#FAF8F4',
        line: '#DFDAD0',
        ink: '#1E1D1A',
        muted: '#57534A',
        redpen: {
          DEFAULT: '#B83227',
          hover: '#9A281F',
          soft: '#FDF2F0',
        },
        ann: {
          spelling: '#C93326',
          grammar: '#B85D00',
          semantic: '#1B5E9E',
          praise: '#1C7447',
        },
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"PingFang TC"',
          '"Noto Sans TC"',
          '"Microsoft JhengHei"',
          '"Segoe UI"',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};
