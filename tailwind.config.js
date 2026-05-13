/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg:           'rgb(from var(--bg) r g b / <alpha-value>)',
        surface:      'rgb(from var(--surface) r g b / <alpha-value>)',
        'surface-2':  'rgb(from var(--surface-2) r g b / <alpha-value>)',
        text:         'rgb(from var(--text) r g b / <alpha-value>)',
        muted:        'rgb(from var(--text-muted) r g b / <alpha-value>)',
        faint:        'rgb(from var(--text-faint) r g b / <alpha-value>)',
        border:       'rgb(from var(--border) r g b / <alpha-value>)',
        'border-strong': 'rgb(from var(--border-strong) r g b / <alpha-value>)',
        primary:      'rgb(from var(--primary) r g b / <alpha-value>)',
        'primary-fg': 'rgb(from var(--primary-fg) r g b / <alpha-value>)',
        'primary-soft': 'rgb(from var(--primary-soft) r g b / <alpha-value>)',
        'primary-hover': 'rgb(from var(--primary-hover) r g b / <alpha-value>)',
        success:      'rgb(from var(--success) r g b / <alpha-value>)',
        'success-soft': 'rgb(from var(--success-soft) r g b / <alpha-value>)',
        warning:      'rgb(from var(--warning) r g b / <alpha-value>)',
        'warning-soft': 'rgb(from var(--warning-soft) r g b / <alpha-value>)',
        danger:       'rgb(from var(--danger) r g b / <alpha-value>)',
        'danger-soft': 'rgb(from var(--danger-soft) r g b / <alpha-value>)',
        info:         'rgb(from var(--info) r g b / <alpha-value>)',
        'info-soft':  'rgb(from var(--info-soft) r g b / <alpha-value>)',
        'gold-soft':   'rgb(from var(--gold-soft) r g b / <alpha-value>)',
        'silver-soft': 'rgb(from var(--silver-soft) r g b / <alpha-value>)',
        'bronze-soft': 'rgb(from var(--bronze-soft) r g b / <alpha-value>)',
      },
      borderRadius: {
        DEFAULT: 'var(--radius)',
        sm: 'var(--radius-sm)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)',
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Inter', 'system-ui', 'Roboto', 'Helvetica', 'Arial', 'sans-serif'],
      },
      fontSize: {
        xs:   ['12px', { lineHeight: '16px' }],
        sm:   ['14px', { lineHeight: '20px' }],
        base: ['16px', { lineHeight: '24px' }],
        lg:   ['18px', { lineHeight: '26px' }],
        xl:   ['22px', { lineHeight: '30px' }],
        '2xl':['28px', { lineHeight: '34px' }],
        '3xl':['36px', { lineHeight: '42px' }],
      },
      boxShadow: {
        sm: 'var(--shadow-sm)',
      },
      ringColor: {
        DEFAULT: 'rgb(from var(--focus-ring) r g b / 0.6)',
      },
    },
  },
  plugins: [],
};
