import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  // Supported locales matching SitecoreAI languages (`en` and `ar-EG`)
  locales: ['en', 'ar-EG'],

  // Used when no locale matches
  defaultLocale: 'en',

  // No prefix is added for the default locale ("as-needed")
  localePrefix: 'as-needed',
});
