/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        espresso: '#3B241B',
        chocolate: '#513426',
        coffee: '#79543D',
        caramel: '#B98255',
        latte: '#D8B99A',
        cream: '#F4EBDD',
        warm: '#FAF7F1',
        sage: '#87917A',
        rose: '#B4624E',
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['Manrope', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(59,36,27,0.04), 0 8px 24px -12px rgba(59,36,27,0.18)',
        lift: '0 2px 4px rgba(59,36,27,0.05), 0 18px 40px -18px rgba(59,36,27,0.35)',
        inset: 'inset 0 1px 0 rgba(255,255,255,0.6)',
      },
      borderRadius: { '4xl': '2rem' },
      keyframes: {
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        floaty: { '0%,100%': { transform: 'translateY(0) rotate(0deg)' }, '50%': { transform: 'translateY(-10px) rotate(6deg)' } },
        steam: { '0%': { opacity: 0, transform: 'translateY(6px) scaleY(.8)' }, '40%': { opacity: .55 }, '100%': { opacity: 0, transform: 'translateY(-26px) scaleY(1.2)' } },
      },
      animation: {
        shimmer: 'shimmer 1.6s infinite',
        floaty: 'floaty 6s ease-in-out infinite',
        steam: 'steam 3.2s ease-out infinite',
      },
    },
  },
  plugins: [],
};
