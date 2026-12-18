/** Bizire-inspired dark glass auction theme */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#121212',
        surface: '#1A1A1A',
        card: '#202020',
        elevated: '#262626',
        gold: { DEFAULT: '#3B82F6', soft: '#93C5FD', deep: '#2563EB' },
        royal: '#2563EB',
        muted: 'rgba(255,255,255,0.60)',
        sold: '#20C77A',
        unsold: '#E34B4B',
      },
      fontFamily: { sans: ['Outfit', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'] },
      boxShadow: {
        card: '0 4px 10px rgba(0,0,0,0.12)',
        glow: '0 0 0 1px rgba(59,130,246,0.55), 0 0 32px -4px rgba(59,130,246,0.35)',
      },
    },
  },
  plugins: [],
};
