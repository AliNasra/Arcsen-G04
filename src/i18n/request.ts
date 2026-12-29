import { getRequestConfig, GetRequestConfigParams } from 'next-intl/server';
import { hasLocale } from 'next-intl';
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
  const locale = hasLocale(routing.locales, parsedLocale)
    ? parsedLocale
    : routing.defaultLocale;

  const messages: Record<string, NestedMessages> = {};

  if (parsedSite) {
    const rawDictionary = await client.getDictionary({
      locale,
      site: parsedSite,
    });

    messages[parsedSite] = unflattenMessages(
      (rawDictionary ?? {}) as Record<string, unknown>
    );
  }

  return {
    locale,
    messages,
  };
});