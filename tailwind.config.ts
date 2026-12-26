import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Royal blue primary palette
        royal: {
          50: "#eef3ff",
          100: "#dce6ff",
          200: "#b9ccff",
          300: "#8eaaff",
          400: "#6385f5",
          500: "#4169e1",
          600: "#2f53cc",
          700: "#2442a8",
          800: "#203887",
          900: "#1e326b",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "var(--font-khmer)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 1px 2px rgba(15, 23, 42, 0.04), 0 4px 16px rgba(15, 23, 42, 0.04)",
      },
    },
  },
  plugins: [],
};

export default config;
