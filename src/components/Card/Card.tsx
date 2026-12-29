'use client';

import React from 'react';
import {
  Text,
  Image as SitecoreImage,
  Link as SitecoreLink,
} from '@sitecore-content-sdk/nextjs'; // Use '@sitecore-jss/sitecore-jss-nextjs' if your starter uses JSS
import { useLocale, useMessages } from 'next-intl';
import { CardProps, mapItemToCard } from './Card.props';
import styles from './Card.module.css';

type MessagesMap = Record<string, unknown>;

function lookupMessage(messages: MessagesMap, key: string): string {
  if (!messages || !key) return '';

  const scopes: MessagesMap[] = [messages];
  if (messages.CHU && typeof messages.CHU === 'object') {
    scopes.unshift(messages.CHU as MessagesMap);
  }

  for (const scope of scopes) {
    // 1. Flat dotted key (e.g. scope["News.Badge.Featured"])
    if (typeof scope[key] === 'string') {
      return scope[key] as string;
    }

    // 2. Nested object path (e.g. scope.News.Badge.Featured)
    const parts = key.split('.');
    let current: unknown = scope;
    for (const part of parts) {
      if (current && typeof current === 'object' && part in (current as MessagesMap)) {
        current = (current as MessagesMap)[part];
      } else {
        current = undefined;
        break;
      }
    }
    if (typeof current === 'string') {
      return current;
    }
  }

  return '';
}

function useCardData(props: CardProps) {
  const locale = useLocale();
  const messages = useMessages() as MessagesMap;

  const getDict = (key: string) => lookupMessage(messages, key);

  const labels = {
    years: (count: number | string) =>
      getDict('Program.Meta.Years').replace('{0}', String(count)),
    creditHours: getDict('Program.Meta.CreditHours'),
  };

  const data = mapItemToCard(props.fields || {}, props.templateName, locale, labels);

  const ctaLabel = getDict(data.ctaKey);
  const featuredLabel = getDict('News.Badge.Featured');

  return { ...data, ctaLabel, featuredLabel };
}

function CardCta({
  link,
  label,
}: {
  link?: CardProps['fields']['CardLink'];
  label: string;
}) {
  if (!link?.value?.href) return null;

  return (
    <SitecoreLink field={link} className={`btn-link ${styles.ctaLink}`}>
      <span>{link.value.text || label}</span>
      <span aria-hidden="true" className={styles.arrow}>
        →
      </span>
    </SitecoreLink>
  );
}

/** 1. Default (Vertical) */
export const Default = (props: CardProps) => {
  const { title, subtitle, image, link, tag, ctaLabel } = useCardData(props);

  return (
    <article className={`card ${styles.cardBase} ${styles.default}`}>
      <div className={`${styles.media} ${styles.defaultMedia}`}>
        {image?.value?.src && (
          <SitecoreImage field={image} className={styles.image} />
        )}
      </div>

      <div className={styles.body}>
        {tag && <span className="tag-pill w-fit">{tag}</span>}
        <h3 className={styles.title}>
          <Text field={title} />
        </h3>
        {subtitle?.value && (
          <p className={styles.subtitle}>
            <Text field={subtitle} />
          </p>
        )}
        <CardCta link={link} label={ctaLabel} />
      </div>
    </article>
  );
};

/** 2. Compact (Image + Title only, no outer card border) */
export const Compact = (props: CardProps) => {
  const { title, image, link } = useCardData(props);

  const content = (
    <>
      <div className={`${styles.media} ${styles.compactMedia}`}>
        {image?.value?.src && (
          <SitecoreImage field={image} className={styles.image} />
        )}
      </div>
      <h3 className={styles.compactTitle}>
        <Text field={title} />
      </h3>
    </>
  );

  if (link?.value?.href) {
    return (
      <SitecoreLink field={link} className={styles.compact}>
        {content}
      </SitecoreLink>
    );
  }

  return <article className={styles.compact}>{content}</article>;
};

/** 3. Featured (50/50 Split Horizontal Banner) */
export const Featured = (props: CardProps) => {
  const { title, subtitle, image, link, ctaLabel, featuredLabel } =
    useCardData(props);

  return (
    <article className={`card ${styles.cardBase} ${styles.featured}`}>
      <div className={`${styles.media} ${styles.featuredMedia}`}>
        {image?.value?.src && (
          <SitecoreImage field={image} className={styles.image} />
        )}
      </div>

      <div className={`${styles.body} ${styles.featuredBody}`}>
        {featuredLabel && <span className="eyebrow">{featuredLabel}</span>}
        <h2 className={styles.featuredTitle}>
          <Text field={title} />
        </h2>
        {subtitle?.value && (
          <p className={styles.subtitle}>
            <Text field={subtitle} />
          </p>
        )}
        <CardCta link={link} label={ctaLabel} />
      </div>
    </article>
  );
};

/** 4. Horizontal (Compact Row) */
export const Horizontal = (props: CardProps) => {
  const { title, subtitle, image, link, meta, tag, ctaLabel } =
    useCardData(props);

  return (
    <article className={`card ${styles.cardBase} ${styles.horizontal}`}>
      <div className={`${styles.media} ${styles.horizontalMedia}`}>
        {image?.value?.src && (
          <SitecoreImage field={image} className={styles.image} />
        )}
      </div>

      <div className={`${styles.body} ${styles.horizontalBody}`}>
        <h3 className={styles.title}>
          <Text field={title} />
        </h3>
        {(meta || tag || subtitle?.value) && (
          <p className={styles.meta}>
            {meta || tag || <Text field={subtitle} />}
          </p>
        )}
        <CardCta link={link} label={ctaLabel} />
      </div>
    </article>
  );
};

/** 5. TextOnly (No image, Tag + Date header) */
export const TextOnly = (props: CardProps) => {
  const { title, subtitle, link, tag, date, ctaLabel } = useCardData(props);

  return (
    <article className={`card ${styles.cardBase} ${styles.textOnly}`}>
      <div className={styles.body}>
        {(tag || date) && (
          <div className={styles.textOnlyHeader}>
            {tag ? <span className="tag-pill">{tag}</span> : <span />}
            {date && <time className={styles.date}>{date}</time>}
          </div>
        )}
        <h3 className={styles.title}>
          <Text field={title} />
        </h3>
        {subtitle?.value && (
          <p className={styles.subtitle}>
            <Text field={subtitle} />
          </p>
        )}
        <CardCta link={link} label={ctaLabel} />
      </div>
    </article>
  );
};

export default Default;
