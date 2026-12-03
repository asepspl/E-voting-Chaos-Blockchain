import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  // Bagian content ini sangat penting agar Tailwind tahu file mana yang harus di-scan
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/**/*.{js,ts,jsx,tsx,mdx}", // Menambahkan jangkauan ekstra ke seluruh folder src
  ],
  theme: {
    extend: {
      // Kamu bisa menambahkan kustomisasi warna atau font di sini jika perlu
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "gradient-conic":
          "conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))",
      },
    },
  },
  plugins: [],
};

export default config;