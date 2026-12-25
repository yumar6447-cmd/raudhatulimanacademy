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
        brand: {
          blue: {
            50: "#f0f9ff",
            100: "#e0f2fe",
            200: "#bae6fd",
            500: "#0ea5e9",
            600: "#0284c7",
            700: "#0369a1",
            900: "#0c4a6e",
          },
          green: {
            50: "#ecfdf5",
            100: "#d1fae5",
            200: "#a7f3d0",
            500: "#10b981",
            600: "#059669",
            700: "#047857",
            900: "#064e3b",
          },
        },
      },
    },
  },
  plugins: [],
};

export default config;
