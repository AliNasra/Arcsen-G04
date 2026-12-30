import { getRequestConfig, GetRequestConfigParams } from 'next-intl/server';
import { routing } from './routing';
import client from 'src/lib/sitecore-client';

function unflattenDictionary(flat: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(flat)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      result[key] = unflattenDictionary(value as Record<string, unknown>);
      continue;
    }

    const parts = key.split('.');
    let current = result;
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (!current[part] || typeof current[part] !== 'object') {
        current[part] = {};
      }
      current = current[part] as Record<string, unknown>;
    }
    current[parts[parts.length - 1]] = value;
  }

  return result;
}

export default getRequestConfig(async ({ requestLocale }: GetRequestConfigParams) => {
  const requested = await requestLocale;
  const [parsedSite, parsedLocale] = requested?.split('_') || [];

  const matchedLocale = routing.locales.find(
    (l) => l.toLowerCase() === (parsedLocale || '').toLowerCase()
  );
  const locale = matchedLocale || parsedLocale || routing.defaultLocale;

  let rawDictionary = await client.getDictionary({
    locale,
    site: parsedSite,
  });

  if ((!rawDictionary || Object.keys(rawDictionary).length === 0) && locale.includes('-')) {
    const baseLocale = locale.split('-')[0];
    rawDictionary = await client.getDictionary({
      locale: baseLocale,
      site: parsedSite,
    });
  }

  const unflattened = unflattenDictionary(
    (rawDictionary || {}) as Record<string, unknown>
  );

  const messages: Record<string, unknown> = {
    ...unflattened,
    ...(parsedSite ? { [parsedSite]: unflattened } : {}),
  };

  return {
    locale,
    messages,
  };
});