/** Challenge Premier League – Premium Dark Sports Auction tokens */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#080D19',
        surface: '#111A2B',
        card: '#172338',
        gold: { DEFAULT: '#D6A94F', soft: '#E8C987', deep: '#A27E2E' },
        royal: '#2878E8',
        muted: '#9AA8BA',
        sold: '#20C77A',
        unsold: '#E34B4B',
      },
      fontFamily: { sans: ['"Manrope Variable"', 'Manrope', 'system-ui', 'sans-serif'] },
      boxShadow: {
        card: '0 1px 0 rgba(255,255,255,0.04) inset, 0 12px 32px -12px rgba(0,0,0,0.65)',
        glow: '0 0 0 1px rgba(214,169,79,0.55), 0 0 32px -4px rgba(214,169,79,0.35)',
      },
    },
  },
  plugins: [],
};
