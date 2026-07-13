/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./*.html", "./js/**/*.js"],
  darkMode: "class", // Tema oscuro activado con la clase "dark" en <html>
  theme: {
    extend: {
      colors: {
        // Paleta BarberFlow: dorado premium
        brand: {
          50:  "#fff9e6",
          100: "#fff0bf",
          200: "#ffe699",
          300: "#ffd966",
          400: "#ffcc33",
          500: "#e6b800",
          600: "#b38f00",
          700: "#806600",
          800: "#4d3d00",
          900: "#1a1400",
        },
        // Colores de superficie que cambian según el tema
        surface: {
          DEFAULT: "var(--surface)",
          alt: "var(--surface-alt)",
          raised: "var(--surface-raised)",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        display: ["Bebas Neue", "Impact", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 20px rgba(230, 184, 0, 0.25)",
      },
      animation: {
        "fade-in": "fadeIn 0.3s ease-out",
      },
      keyframes: {
        fadeIn: {
          "0%":   { opacity: 0, transform: "translateY(8px)" },
          "100%": { opacity: 1, transform: "translateY(0)" },
        },
      },
    },
  },
  plugins: [],
};