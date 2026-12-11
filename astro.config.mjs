import { defineConfig } from 'astro/config';

// SITE_URL يُضبط عند النشر (مثل https://hr-events.example.com)
export default defineConfig({
  site: process.env.SITE_URL || 'http://localhost:4321',
  trailingSlash: 'never',
});
