/** @type {import('postcss-load-config').Config} */
const config = {
  plugins: {
    // Di Tailwind v4, plugin ini dipisahkan ke package tersendiri
    // Pastikan kamu sudah menjalankan: npm install @tailwindcss/postcss
    '@tailwindcss/postcss': {},
    'autoprefixer': {},
  },
};

export default config;