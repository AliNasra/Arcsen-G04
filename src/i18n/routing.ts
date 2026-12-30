import { defineRouting } from 'next-intl/routing';
import sitecoreConfig from 'sitecore.config';

export const routing = defineRouting({
  // Supported locales matching SitecoreAI languages (`en` and `ar-EG`)
  locales: Array.from(new Set([sitecoreConfig.defaultLanguage, 'ar-EG'])),

  // Used when no locale matches
  defaultLocale: sitecoreConfig.defaultLanguage,

  // No prefix is added for the default locale ("as-needed")
  localePrefix: 'as-needed',
});
