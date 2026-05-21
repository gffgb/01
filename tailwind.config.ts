import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          50: "#f7f7f5",
          100: "#eceae5",
          200: "#d8d2c5",
          600: "#58524a",
          800: "#282521",
          950: "#171513",
        },
        flame: {
          500: "#d95f33",
          600: "#bf4d26",
        },
        teal: {
          600: "#28756f",
          700: "#1f5f5a",
        },
      },
      boxShadow: {
        soft: "0 16px 48px rgba(23, 21, 19, 0.10)",
      },
    },
  },
  plugins: [],
};

export default config;
