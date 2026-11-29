/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: [
    './index.html',
    './src/**/*.{vue,js,ts,jsx,tsx}',
  ],
  theme: {
    container: {
      center: true,
      padding: '2rem',
      screens: {
        '2xl': '1400px',
      },
    },
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        display: ['Bebas Neue', 'cursive', 'sans-serif'],
      },
      colors: {
        // Brand Accents (compartidos entre superficies)
        primary: {
          DEFAULT: '#7A1F2B',
          hover: '#5E1620',
          foreground: '#F2EAD8',
        },
        accent: {
          DEFAULT: '#C9A24B',
          foreground: '#1B1918',
        },
        success: {
          DEFAULT: '#3F6B4A',
          foreground: '#FFFFFF',
        },
        danger: {
          DEFAULT: '#C1443B',
          foreground: '#FFFFFF',
        },

        // Superficie de marketing (oscura)
        'bg-marketing': '#1B1918',
        'surface-marketing': '#252220',
        'ink-marketing': '#F2EAD8',
        'muted-marketing': '#8A8073',
        'border-marketing': '#3A322C',

        // Superficie operativa (clara)
        'bg-operational': '#F5F1E8',
        'surface-operational': '#FFFFFF',
        'ink-operational': '#1B1918',
        'border-operational': '#E3DCCB',
        'muted-operational': '#6B6153',

        // Aliases semánticos para shadcn-vue
        background: '#F5F1E8',
        foreground: '#1B1918',
        card: {
          DEFAULT: '#FFFFFF',
          foreground: '#1B1918',
        },
        popover: {
          DEFAULT: '#FFFFFF',
          foreground: '#1B1918',
        },
        muted: {
          DEFAULT: '#E3DCCB',
          foreground: '#6B6153',
        },
        destructive: {
          DEFAULT: '#C1443B',
          foreground: '#FFFFFF',
        },
        border: '#E3DCCB',
        input: '#E3DCCB',
        ring: '#7A1F2B',
      },
      borderRadius: {
        lg: '0.5rem',
        md: 'calc(0.5rem - 2px)',
        sm: 'calc(0.5rem - 4px)',
      },
    },
  },
  plugins: [],
}
