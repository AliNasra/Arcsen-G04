import { getRequestConfig, GetRequestConfigParams } from 'next-intl/server';
import { routing } from './routing';
import client from 'src/lib/sitecore-client';

type NestedMessages = {
  [key: string]: string | NestedMessages;
};

function unflattenMessages(flat: Record<string, unknown>): NestedMessages {
  const result: NestedMessages = {};

  for (const [key, value] of Object.entries(flat)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      result[key] = unflattenMessages(value as Record<string, unknown>);
      continue;
    }

    const parts = key.split('.');
    let current: NestedMessages = result;

    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (typeof current[part] !== 'object' || current[part] === null) {
        current[part] = {};
      }
      current = current[part] as NestedMessages;
    }

    current[parts[parts.length - 1]] = String(value ?? '');
  }

  return result;
}

export default getRequestConfig(async ({ requestLocale }: GetRequestConfigParams) => {
  // set by the catch-all route setRequestLocale
  // to support SSG and multisite here we expect both site and locale in the format {site}_{locale}
  const requested = await requestLocale;
  const [parsedSite, parsedLocale] = requested?.split('_') || [];

  const matchedLocale = routing.locales.find(
    (l) => l.toLowerCase() === (parsedLocale || '').toLowerCase()
  );
  const locale = matchedLocale || parsedLocale || routing.defaultLocale;

  let rawDictionary = parsedSite
    ? await client.getDictionary({
        locale,
        site: parsedSite,
      })
    : {};

  if (
    parsedSite &&
    (!rawDictionary || Object.keys(rawDictionary).length === 0) &&
    locale.includes('-')
  ) {
    const baseLocale = locale.split('-')[0];
    rawDictionary = await client.getDictionary({
      locale: baseLocale,
      site: parsedSite,
    });
  }

  const unflattened = unflattenMessages(
    (rawDictionary ?? {}) as Record<string, unknown>
  );

  const messages: Record<string, NestedMessages | string> = {
    ...unflattened,
    ...(parsedSite ? { [parsedSite]: unflattened } : {}),
  };

  messages[parsedSite] = unflattenMessages(dictionary as Record<string, unknown>);

  return {
    locale,
    messages,
  };
});