import { getRequestConfig, GetRequestConfigParams } from 'next-intl/server';
import { hasLocale } from 'next-intl';
import { routing } from './routing';
import client from 'src/lib/sitecore-client';

/**
 * Converts flat dot-delimited Sitecore dictionary keys (e.g. `"Footer.Legal.Privacy"`)
 * into nested objects expected by `next-intl` v4.
 */
function unflattenMessages(flat: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  for (const [rawKey, value] of Object.entries(flat)) {
    const parts = rawKey.split('.').filter(Boolean);
    if (parts.length === 0) continue;

    let current = result;
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      const existing = current[part];
      if (!existing || typeof existing !== 'object' || Array.isArray(existing)) {
        current[part] = {};
      }
      current = current[part] as Record<string, unknown>;
    }

    const leafKey = parts[parts.length - 1];
    current[leafKey] = value;
  }

  return result;
}

export default getRequestConfig(async ({ requestLocale }: GetRequestConfigParams) => {
  // set by the catch-all route setRequestLocale
  // to support SSG and multisite here we expect both site and locale in the format {site}_{locale}
  const requested = await requestLocale;
  const [parsedSite, parsedLocale] = requested?.split('_') || [];
  const locale = hasLocale(routing.locales, parsedLocale) ? parsedLocale : routing.defaultLocale;

  const messages: Record<string, object> = {};
  const dictionary = await client.getDictionary({
    locale,
    site: parsedSite,
  });

  messages[parsedSite] = unflattenMessages(dictionary as Record<string, unknown>);

  return {
    locale,
    messages,
  };
});
