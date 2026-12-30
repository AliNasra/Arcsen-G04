'use client';

import React from 'react';
import {
  RichText as SitecoreRichText,
  useSitecore,
  type RichTextField,
  type ComponentParams,
  type ComponentRendering,
} from '@sitecore-content-sdk/nextjs';
import { useLocale, useTranslations } from 'next-intl';
import styles from './FieldRichText.module.css';

export interface FieldRichTextProps {
  rendering?: ComponentRendering & { params?: ComponentParams };
  params?: ComponentParams;
  fields?: Record<string, RichTextField | undefined>;
  field?: RichTextField;
  compact?: boolean;
  muted?: boolean;
  className?: string;
}

function useIsRtl(): boolean {
  const { page } = useSitecore();
  const intlLocale = useLocale();
  const activeLocale = (page?.locale || intlLocale || '').toLowerCase();
  return activeLocale === 'ar-eg' || activeLocale.startsWith('ar');
}

function useTranslatedHeading(dictionaryKey?: string): string | undefined {
  const { page } = useSitecore();
  const t = useTranslations();

  const key = dictionaryKey?.trim();
  if (!key) return undefined;

  // 1. Check Sitecore DictionaryPhrases attached to the layout context
  const sitecoreDict = (
    page?.layout?.sitecore as { context?: { dictionary?: Record<string, string> } } | undefined
  )?.context?.dictionary;

  if (sitecoreDict?.[key]) {
    return sitecoreDict[key];
  }

  // 2. Fallback to next-intl messages dictionary
  try {
    if (t.has(key)) {
      return t(key);
    }
  } catch {
    // Fallback to raw key if not found in dictionary
  }

  return key;
}

export const Default = ({
  fields,
  field,
  params,
  rendering,
  compact = false,
  muted = false,
  className = '',
}: FieldRichTextProps) => {
  const { page } = useSitecore();
  const isRtl = useIsRtl();
  const isEditing = Boolean(page?.mode?.isEditing);

  const mergedParams = { ...rendering?.params, ...params };
  const targetFieldName = mergedParams?.Field?.trim();
  const headingKey = mergedParams?.HeadingDictionaryKey?.trim();

  const routeFields = page?.layout?.sitecore?.route?.fields as
    | Record<string, RichTextField | undefined>
    | undefined;

  const resolvedField =
    field ||
    (targetFieldName ? fields?.[targetFieldName] || routeFields?.[targetFieldName] : undefined) ||
    fields?.Text ||
    fields?.Content ||
    fields?.Body;

  const translatedHeading = useTranslatedHeading(headingKey);

  if (!resolvedField?.value && !isEditing) return null;

  const isCompact = compact || mergedParams?.Compact === '1';
  const isMuted = muted || mergedParams?.Muted === '1';

  return (
    <section
      dir={isRtl ? 'rtl' : 'ltr'}
      className={`${styles.wrapper} ${isCompact ? styles.wrapperCompact : ''} ${className}`.trim()}
    >
      {translatedHeading && <h2 className={styles.heading}>{translatedHeading}</h2>}

      <div
        className={`${styles.richText} ${isCompact ? styles.richTextCompact : ''} ${
          isMuted ? styles.richTextMuted : ''
        }`.trim()}
      >
        <SitecoreRichText field={resolvedField} />
      </div>
    </section>
  );
};

export const Compact = (props: FieldRichTextProps) => (
  <Default {...props} compact />
);