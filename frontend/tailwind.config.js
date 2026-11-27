/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        navy: "#10243A",
        teal: "#14B8A6",
        blue: "#2563EB",
        canvas: "#F7F9FC",
        line: "#E7EDF4",
      },
      fontFamily: {
        sans: ["DM Sans", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["Manrope", "DM Sans", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 8px 28px rgb(16 36 58 / 6%)",
        floating: "0 20px 60px rgb(16 36 58 / 12%)",
      },
    },
  },
  plugins: [],
};
