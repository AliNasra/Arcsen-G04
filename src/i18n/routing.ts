import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  locales: ['en', 'ar-EG'],
  defaultLocale: 'en',
  localePrefix: 'as-needed',
});