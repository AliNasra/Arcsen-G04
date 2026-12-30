'use client';

import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import {
  Text,
  useSitecore,
  type Field,
} from '@sitecore-content-sdk/nextjs';
import { useLocale, useTranslations } from 'next-intl';
import {
  Default as DefaultCard,
  Compact as CompactCard,
  Featured as FeaturedCard,
  Horizontal as HorizontalCard,
  TextOnly as TextOnlyCard,
} from '../Card/Card';
import type {
  CardVariantName,
  CarouselBarProps,
  CarouselCardFields,
  CarouselChildItem,
} from './CarouselBar.props';
import styles from './CarouselBar.module.css';

const CARD_COMPONENTS: Record<CardVariantName, typeof DefaultCard> = {
  Default: DefaultCard,
  Compact: CompactCard,
  Featured: FeaturedCard,
  Horizontal: HorizontalCard,
  TextOnly: TextOnlyCard,
};

const CARD_VARIANT_ALIASES: Record<string, CardVariantName> = {
  default: 'Default',
  horizontal: 'Horizontal',
  compact: 'Compact',
  textonly: 'TextOnly',
  featured: 'Featured',
};

function normalizeCardVariant(rawParam: unknown): CardVariantName | undefined {
  if (!rawParam) return undefined;

  let extracted = '';

  if (typeof rawParam === 'string') {
    const trimmed = rawParam.trim();
    if (trimmed.startsWith('{') && trimmed.endsWith('}') && trimmed.includes('"')) {
      try {
        const parsed = JSON.parse(trimmed) as { name?: string; displayName?: string };
        extracted = parsed.name || parsed.displayName || '';
      } catch {
        extracted = trimmed;
      }
    } else {
      extracted = trimmed;
    }
  } else if (typeof rawParam === 'object') {
    const obj = rawParam as {
      name?: string;
      displayName?: string;
      fields?: { Name?: { value?: string } };
    };
    extracted = obj.name || obj.displayName || obj.fields?.Name?.value || '';
  }

  const cleanGuid = extracted.replace(/[{}]/g, '').toLowerCase();
  if (CARD_VARIANT_ALIASES[cleanGuid]) {
    return CARD_VARIANT_ALIASES[cleanGuid];
  }

  const normalizedKey = extracted.replace(/[\s_-]+/g, '').toLowerCase();
  return CARD_VARIANT_ALIASES[normalizedKey];
}

function resolveParamCaseInsensitive(
  paramsObj: Record<string, unknown> | undefined,
  targetKey: string
): unknown {
  if (!paramsObj) return undefined;
  if (paramsObj[targetKey] !== undefined) return paramsObj[targetKey];

  const lowerTarget = targetKey.toLowerCase();
  for (const [k, v] of Object.entries(paramsObj)) {
    if (k.toLowerCase() === lowerTarget) {
      return v;
    }
  }
  return undefined;
}

function isCardableEntityItem(item: CarouselChildItem): boolean {
  if (!item || typeof item !== 'object') return false;
  if ((item.templateName || '').toLowerCase().includes('folder')) return false;

  const f = item.fields;
  if (!f || typeof f !== 'object') return false;

  return (
    'Title' in f ||
    'CardSubtitle' in f ||
    'CardImage' in f ||
    'CardLink' in f ||
    'Tag' in f
  );
}

function useIsRtl(): boolean {
  const { page } = useSitecore();
  const intlLocale = useLocale();
  const activeLocale = (page?.locale || intlLocale || '').toLowerCase();
  return activeLocale === 'ar-eg' || activeLocale.startsWith('ar');
}

function useTranslatedFallback(rawValue?: string): string | undefined {
  const { page } = useSitecore();
  const t = useTranslations();

  const key = rawValue?.trim();
  if (!key) return undefined;

  const sitecoreDict = (
    page?.layout?.sitecore as { context?: { dictionary?: Record<string, string> } } | undefined
  )?.context?.dictionary;

  if (sitecoreDict?.[key]) {
    return sitecoreDict[key];
  }

  try {
    if (t.has(key)) {
      return t(key);
    }
  } catch {
    // Fall back to literal string when not a dictionary key
  }

  return key;
}

type CarouselOrientation = 'horizontal' | 'vertical';

interface CarouselBaseProps extends CarouselBarProps {
  orientation: CarouselOrientation;
  defaultCardVariant: CardVariantName;
}

const CarouselBase = ({
  fields,
  params,
  rendering,
  orientation,
  defaultCardVariant,
}: CarouselBaseProps) => {
  const { page } = useSitecore();
  const isRtl = useIsRtl();
  const isEditing = Boolean(page?.mode?.isEditing);

  const mergedParams = useMemo(
    () => ({ ...rendering?.params, ...params }),
    [rendering?.params, params]
  );

  const rawCardVariant = resolveParamCaseInsensitive(mergedParams, 'CardVariant');

  const eyebrowField = fields?.Eyebrow as Field<string> | undefined;
  const headerField = fields?.Header as Field<string> | undefined;

  const legacyEyebrow = useTranslatedFallback(
    resolveParamCaseInsensitive(mergedParams, 'Eyebrow') as string | undefined
  );
  const legacyHeader = useTranslatedFallback(
    resolveParamCaseInsensitive(mergedParams, 'Header') as string | undefined
  );

  const hasEyebrow = Boolean(eyebrowField?.value || legacyEyebrow || isEditing);
  const hasHeader = Boolean(headerField?.value || legacyHeader || isEditing);

  const items: CarouselChildItem[] = useMemo(() => {
    const raw = Array.isArray(fields?.CarouselData)
      ? fields.CarouselData
      : Array.isArray(fields?.Items)
        ? fields.Items
        : [];
    return raw.filter(isCardableEntityItem);
  }, [fields]);

  const activeCardVariant: CardVariantName =
    normalizeCardVariant(rawCardVariant) || defaultCardVariant;

  const SelectedCard = CARD_COMPONENTS[activeCardVariant] || DefaultCard;
  const isHorizontal = orientation === 'horizontal';
  const isWideCard =
    activeCardVariant === 'Horizontal' || activeCardVariant === 'Featured';
  const isCompactCard =
    activeCardVariant === 'Compact' || activeCardVariant === 'TextOnly';

  const containerLayoutClass = isHorizontal
    ? `${styles.track} ${
        isWideCard ? styles.trackWide : isCompactCard ? styles.trackCompact : ''
      }`.trim()
    : `${styles.singleColumnList} ${
        !isWideCard ? styles.singleColumnCompact : ''
      }`.trim();

  const trackRef = useRef<HTMLDivElement>(null);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(true);

  const updateScrollState = useCallback(() => {
    if (!isHorizontal) return;
    const el = trackRef.current;
    if (!el) return;

    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 1) {
      setCanScrollPrev(false);
      setCanScrollNext(false);
      return;
    }

    const currentScroll = Math.abs(el.scrollLeft);
    setCanScrollPrev(currentScroll > 2);
    setCanScrollNext(currentScroll < maxScroll - 2);
  }, [isHorizontal]);

  useEffect(() => {
    if (!isHorizontal) return;
    updateScrollState();
    window.addEventListener('resize', updateScrollState);
    return () => window.removeEventListener('resize', updateScrollState);
  }, [updateScrollState, isHorizontal, items.length, activeCardVariant]);

  const handleScroll = (direction: 'prev' | 'next') => {
    const el = trackRef.current;
    if (!el) return;

    const step = Math.max(el.clientWidth * 0.75, 260);
    const delta = direction === 'next' ? step : -step;
    el.scrollBy({
      left: isRtl ? -delta : delta,
      behavior: 'smooth',
    });
  };

  const cardParams = useMemo(
    () => ({ ...mergedParams, FieldNames: activeCardVariant }),
    [mergedParams, activeCardVariant]
  );

  const cardRendering = useMemo(
    () => ({
      ...rendering,
      uid: undefined,
      params: cardParams,
    }),
    [rendering, cardParams]
  );

  if (items.length === 0 && !isEditing) return null;

  const ariaGroupLabel =
    headerField?.value || legacyHeader || 'Carousel controls';

  return (
    <section dir={isRtl ? 'rtl' : 'ltr'} className={styles.section}>
      <div className={styles.container}>
        {(hasEyebrow || hasHeader || (isHorizontal && items.length > 1)) && (
          <div className={styles.headerRow}>
            <div className={styles.headingGroup}>
              {hasEyebrow && (
                <p className={styles.eyebrow}>
                  {eyebrowField ? <Text field={eyebrowField} /> : legacyEyebrow}
                </p>
              )}
              {hasHeader && (
                <h2 className={styles.header}>
                  {headerField ? <Text field={headerField} /> : legacyHeader}
                </h2>
              )}
            </div>

            {isHorizontal && items.length > 1 && (
              <div
                className={styles.controls}
                role="group"
                aria-label={ariaGroupLabel}
              >
                <button
                  type="button"
                  onClick={() => handleScroll('prev')}
                  disabled={!canScrollPrev}
                  aria-label={isRtl ? 'Next' : 'Previous'}
                  className={styles.navButton}
                >
                  <span aria-hidden="true" className={styles.navArrow}>
                    ←
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleScroll('next')}
                  disabled={!canScrollNext}
                  aria-label={isRtl ? 'Previous' : 'Next'}
                  className={styles.navButton}
                >
                  <span aria-hidden="true" className={styles.navArrow}>
                    →
                  </span>
                </button>
              </div>
            )}
          </div>
        )}

        <div
          ref={isHorizontal ? trackRef : undefined}
          onScroll={isHorizontal ? updateScrollState : undefined}
          className={containerLayoutClass}
        >
          {items.map((item, idx) => {
            const resolvedCardLink = item.fields?.CardLink?.value?.href
              ? item.fields.CardLink
              : fields?.CardLink?.value?.href
                ? fields.CardLink
                : item.url
                  ? { value: { href: item.url } }
                  : undefined;

            const cardFields: CarouselCardFields = {
              ...(item.fields || {}),
              CardLink: resolvedCardLink,
            };

            return (
              <div key={item.id || idx} className={styles.slide}>
                <SelectedCard
                  rendering={cardRendering}
                  params={cardParams}
                  fields={cardFields}
                  templateName={item.templateName}
                />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export const Default = (props: CarouselBarProps) => (
  <CarouselBase {...props} orientation="horizontal" defaultCardVariant="Default" />
);

export const SideSingleColumn = (props: CarouselBarProps) => (
  <CarouselBase {...props} orientation="vertical" defaultCardVariant="Horizontal" />
);