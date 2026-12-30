'use client';

import React from 'react';
import {
  Text,
  RichText as SitecoreRichText,
  Link as SitecoreLink,
  useSitecore,
  type Field,
} from '@sitecore-content-sdk/nextjs';
import { useLocale } from 'next-intl';
import type { CtaBlockFields, CtaBlockProps } from './CTA-Block.props';
import styles from './CTA-Block.module.css';

function useResolvedTitle(fields?: CtaBlockFields): Field<string> | undefined {
  const { page } = useSitecore();
  if (fields?.Title?.value) return fields.Title;

  const routeFields = page?.layout?.sitecore?.route?.fields as
    | {
        TuitionFees?: Field<string>;
        DataSource?: { fields?: { TuitionFees?: Field<string> } };
      }
    | undefined;

  return routeFields?.DataSource?.fields?.TuitionFees || routeFields?.TuitionFees;
}

function useIsRtl(): boolean {
  const { page } = useSitecore();
  const intlLocale = useLocale();
  const activeLocale = (page?.locale || intlLocale || '').toLowerCase();
  return activeLocale === 'ar-eg' || activeLocale.startsWith('ar');
}

/** 1. Default — Full-Width Terracotta Promo Band with High-Contrast White CTA Button */
export const Default = ({ fields }: CtaBlockProps) => {
  const resolvedTitle = useResolvedTitle(fields);
  const isRtl = useIsRtl();
  if (!fields) return null;

  return (
    <section dir={isRtl ? 'rtl' : 'ltr'} className={styles.defaultBand}>
      <div className={`${styles.container} ${styles.defaultInner}`}>
        <div className={styles.defaultCopy}>
          {fields.Eyebrow?.value && (
            <p
              className={`${styles.eyebrow} ${styles.eyebrowUppercase} ${styles.eyebrowLight} ${styles.defaultEyebrow}`}
            >
              <Text field={fields.Eyebrow} />
            </p>
          )}
          {resolvedTitle?.value && (
            <h2 className={styles.defaultTitle}>
              <Text field={resolvedTitle} />
            </h2>
          )}
          {fields.Content?.value && (
            <SitecoreRichText
              field={fields.Content}
              className={`${styles.checklist} ${styles.checklistInverse} ${styles.defaultBody}`}
            />
          )}
        </div>

        {fields.ButtonLink?.value?.href && (
          <div className={styles.defaultActions}>
            <SitecoreLink field={fields.ButtonLink} className={styles.ctaButtonInverse}>
              <span>{fields.ButtonLink.value.text}</span>
              <span aria-hidden="true" className={styles.arrow}>
                →
              </span>
            </SitecoreLink>
          </div>
        )}
      </div>
    </section>
  );
};

/** 2. SideBox — Positioned to the right in LTR and left in RTL with buffer distance & EndText */
export const SideBox = ({ fields }: CtaBlockProps) => {
  const resolvedTitle = useResolvedTitle(fields);
  const isRtl = useIsRtl();
  if (!fields) return null;

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className={styles.sideBoxWrapper}>
      <aside className={styles.sideBox}>
        {fields.Eyebrow?.value && (
          <p className={`${styles.eyebrow} ${styles.eyebrowMuted} ${styles.sideBoxEyebrow}`}>
            <Text field={fields.Eyebrow} />
          </p>
        )}
        {resolvedTitle?.value && (
          <h3 className={styles.sideBoxTitle}>
            <Text field={resolvedTitle} />
          </h3>
        )}
        {fields.Content?.value && (
          <SitecoreRichText
            field={fields.Content}
            className={`${styles.checklist} ${styles.sideBoxBody}`}
          />
        )}

        {(fields.ButtonLink?.value?.href || fields.EndText?.value) && (
          <div className={styles.sideBoxFooter}>
            {fields.ButtonLink?.value?.href && (
              <SitecoreLink
                field={fields.ButtonLink}
                className={`${styles.ctaButton} ${styles.ctaButtonFull}`}
              >
                <span>{fields.ButtonLink.value.text}</span>
              </SitecoreLink>
            )}
            {fields.EndText?.value && (
              <p className={styles.sideBoxEndText}>
                <Text field={fields.EndText} />
              </p>
            )}
          </div>
        )}
      </aside>
    </div>
  );
};

/** 3. DarkSideBox — Grounded Ink Sidebar Card positioned right (LTR) / left (RTL) with buffer & EndText */
export const DarkSideBox = ({ fields }: CtaBlockProps) => {
  const resolvedTitle = useResolvedTitle(fields);
  const isRtl = useIsRtl();
  if (!fields) return null;

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className={styles.sideBoxWrapper}>
      <aside className={styles.darkSideBox}>
        {fields.Eyebrow?.value && (
          <p
            className={`${styles.eyebrow} ${styles.eyebrowUppercase} ${styles.eyebrowLight} ${styles.sideBoxEyebrow}`}
          >
            <Text field={fields.Eyebrow} />
          </p>
        )}
        {resolvedTitle?.value && (
          <h3 className={styles.darkSideBoxTitle}>
            <Text field={resolvedTitle} />
          </h3>
        )}
        {fields.Content?.value && (
          <SitecoreRichText
            field={fields.Content}
            className={`${styles.checklist} ${styles.darkSideBoxBody}`}
          />
        )}

        {(fields.ButtonLink?.value?.href || fields.EndText?.value) && (
          <div className={styles.darkSideBoxFooter}>
            {fields.ButtonLink?.value?.href && (
              <SitecoreLink
                field={fields.ButtonLink}
                className={`${styles.ctaButton} ${styles.ctaButtonFull}`}
              >
                <span>{fields.ButtonLink.value.text}</span>
              </SitecoreLink>
            )}
            {fields.EndText?.value && (
              <p className={styles.darkSideBoxEndText}>
                <Text field={fields.EndText} />
              </p>
            )}
          </div>
        )}
      </aside>
    </div>
  );
};

/** 4. SmallInline — Centered Editorial Inline Callout Strip */
export const SmallInline = ({ fields }: CtaBlockProps) => {
  const resolvedTitle = useResolvedTitle(fields);
  const isRtl = useIsRtl();
  if (!fields) return null;

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className={styles.smallInlineOuter}>
      <aside className={styles.smallInline}>
        <div className={styles.smallInlineInner}>
          <div>
            {fields.Eyebrow?.value && (
              <p
                className={`${styles.eyebrow} ${styles.eyebrowUppercase} ${styles.eyebrowPrimary} ${styles.smallInlineEyebrow}`}
              >
                <Text field={fields.Eyebrow} />
              </p>
            )}
            {resolvedTitle?.value && (
              <h3 className={styles.smallInlineTitle}>
                <Text field={resolvedTitle} />
              </h3>
            )}
            {fields.Content?.value && (
              <SitecoreRichText field={fields.Content} className={styles.smallInlineBody} />
            )}
          </div>
          {fields.ButtonLink?.value?.href && (
            <SitecoreLink field={fields.ButtonLink} className={styles.inlineLink}>
              <span>{fields.ButtonLink.value.text}</span>
              <span aria-hidden="true" className={styles.arrow}>
                →
              </span>
            </SitecoreLink>
          )}
        </div>
      </aside>
    </div>
  );
};

/** 5. Line — Compact Top/Bottom Hairline Strip */
export const Line = ({ fields }: CtaBlockProps) => {
  const resolvedTitle = useResolvedTitle(fields);
  const isRtl = useIsRtl();
  if (!fields) return null;

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className={styles.lineBand}>
      <div className={`${styles.container} ${styles.lineInner}`}>
        <div className={styles.lineLeft}>
          {fields.Eyebrow?.value && (
            <span className={styles.linePill}>
              <Text field={fields.Eyebrow} />
            </span>
          )}
          {resolvedTitle?.value && (
            <p className={styles.lineTitle}>
              <Text field={resolvedTitle} />
            </p>
          )}
        </div>
        {fields.ButtonLink?.value?.href && (
          <SitecoreLink field={fields.ButtonLink} className={styles.inlineLink}>
            <span>{fields.ButtonLink.value.text}</span>
            <span aria-hidden="true" className={styles.arrow}>
              →
            </span>
          </SitecoreLink>
        )}
      </div>
    </div>
  );
};