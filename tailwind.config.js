/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    screens: {
      xs: '360px',
      sm: '480px',
      md: '768px',
      lg: '1024px',
      xl: '1280px',
      '2xl': '1536px',
    },
    extend: {
      colors: {
        canvas: 'rgb(var(--rgb-canvas) / <alpha-value>)',
        surface: 'rgb(var(--rgb-surface) / <alpha-value>)',
        'surface-muted': 'rgb(var(--rgb-surface-muted) / <alpha-value>)',
        'hero-tint': 'rgb(var(--rgb-hero-tint) / <alpha-value>)',
        border: 'rgb(var(--rgb-border) / <alpha-value>)',
        'border-strong': 'rgb(var(--rgb-border-strong) / <alpha-value>)',
        ink: 'rgb(var(--rgb-ink) / <alpha-value>)',
        'ink-muted': 'rgb(var(--rgb-ink-muted) / <alpha-value>)',
        brand: {
          DEFAULT: 'rgb(var(--rgb-brand) / <alpha-value>)',
          hover: 'rgb(var(--rgb-brand-hover) / <alpha-value>)',
          fg: 'rgb(var(--rgb-brand-fg) / <alpha-value>)',
          soft: 'rgb(var(--rgb-brand-soft) / <alpha-value>)',
        },
        accent: 'var(--accent)',
        glow: 'rgb(var(--rgb-glow) / <alpha-value>)',
        amber: {
          signal: 'rgb(var(--rgb-amber) / <alpha-value>)',
          text: 'rgb(var(--rgb-amber-text) / <alpha-value>)',
          bg: 'rgb(var(--rgb-amber-bg) / <alpha-value>)',
        },
        crimson: {
          DEFAULT: 'rgb(var(--rgb-crimson) / <alpha-value>)',
          bg: 'rgb(var(--rgb-crimson-bg) / <alpha-value>)',
        },
        urgent: {
          DEFAULT: 'rgb(var(--rgb-urgent) / <alpha-value>)',
          bg: 'rgb(var(--rgb-urgent-bg) / <alpha-value>)',
        },
        success: {
          DEFAULT: 'rgb(var(--rgb-success) / <alpha-value>)',
          bg: 'rgb(var(--rgb-success-bg) / <alpha-value>)',
        },
        indigo: {
          signal: 'rgb(var(--rgb-indigo) / <alpha-value>)',
          bg: 'rgb(var(--rgb-indigo-bg) / <alpha-value>)',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'Plus Jakarta Sans Variable',
          'Noto Sans Tamil',
          'Plus Jakarta Fallback',
          'Tamil Fallback',
          'sans-serif',
        ],
        display: [
          'Poppins',
          'Inter',
          'Plus Jakarta Sans Variable',
          'Noto Sans Tamil',
          'Plus Jakarta Fallback',
          'sans-serif',
        ],
        stat: [
          'Barlow Condensed',
          'Plus Jakarta Sans Variable',
          'Noto Sans Tamil',
          'sans-serif',
        ],
        mono: [
          'JetBrains Mono Variable',
          'Noto Sans Tamil',
          'JetBrains Mono Fallback',
          'monospace',
        ],
      },
      boxShadow: {
        shell: 'var(--shadow-shell)',
        card: 'var(--shadow-card)',
        floating: 'var(--shadow-floating)',
        accent: 'var(--shadow-accent)',
      },
    },
  },
  plugins: [],
};
