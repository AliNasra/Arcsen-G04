'use client';

import React, { JSX, Suspense, useMemo } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  Field,
  FieldMetadata,
  LinkField,
  Text,
} from '@sitecore-content-sdk/nextjs';
import { CompatibleLink } from 'components/content-sdk/CompatibleLink';
import { UtilityBarFields, UtilityBarNavItem } from './utility-bar.props';

const HOTLINE_MAX_LENGTH = 80;

interface LocaleOption {
  code: string;
  label: string;
  lang: string;
  dir: 'ltr' | 'rtl';
}

const LOCALE_OPTIONS: LocaleOption[] = [
  { code: 'en', label: 'English', lang: 'en', dir: 'ltr' },
  { code: 'ar-EG', label: 'العربية', lang: 'ar', dir: 'rtl' },
];

export function isShowLanguageSwitcherEnabled(
  field?: Field<boolean | string | number>
): boolean {
  if (!field || field.value === undefined || field.value === null || field.value === '') {
    return true;
  }
  if (typeof field.value === 'boolean') return field.value;
  if (typeof field.value === 'number') return field.value !== 0;
  const normalized = field.value.trim().toLowerCase();
  return normalized !== '0' && normalized !== 'false';
}

export function formatHotlineLabel(value?: string): string {
  if (!value) return '';
  return value.length > HOTLINE_MAX_LENGTH ? value.slice(0, HOTLINE_MAX_LENGTH) : value;
}

export function buildLocaleHref(
  pathname: string | null,
  targetLocale: string,
  searchParamsString: string
): string {
  const safePath = pathname && pathname.startsWith('/') ? pathname : '/';
  const segments = safePath.split('/').filter(Boolean);
  const firstSegment = segments[0]?.toLowerCase();

  const knownPrefixes = ['en', 'en-eg', 'ar', 'ar-eg'];
  if (firstSegment && knownPrefixes.includes(firstSegment)) {
    segments.shift();
  }

  const normalizedTarget = targetLocale.toLowerCase();
  const basePath =
    normalizedTarget === 'en'
      ? segments.length > 0
        ? `/${segments.join('/')}`
        : '/'
      : segments.length > 0
        ? `/${targetLocale}/${segments.join('/')}`
        : `/${targetLocale}`;

  return searchParamsString ? `${basePath}?${searchParamsString}` : basePath;
}

function isArabicLocale(locale?: string): boolean {
  return Boolean(locale && locale.toLowerCase().startsWith('ar'));
}

function getNavItemLabel(item: UtilityBarNavItem): string {
  return (
    item.fields?.Label?.value ||
    item.fields?.Link?.value?.text ||
    item.fields?.Title?.value ||
    item.fields?.Text?.value ||
    item.displayName ||
    item.name ||
    ''
  );
}

function resolveNavItemLink(item: UtilityBarNavItem): LinkField | undefined {
  const link = item.fields?.Link as (LinkField & FieldMetadata) | undefined;
  if (link?.value?.href || link?.metadata) {
    return link;
  }
  if (item.url) {
    return {
      value: {
        href: item.url,
        text: getNavItemLabel(item),
      },
    };
  }
  return undefined;
}

const LanguageSwitcherLinks = ({
  currentLocale,
  searchString,
}: {
  currentLocale: string;
  searchString: string;
}): JSX.Element => {
  const pathname = usePathname();
  const effectiveLocale =
    pathname && /^\/ar(?:-eg)?(?:\/|$)/i.test(pathname) ? 'ar-EG' : currentLocale;

  return (
    <nav
      aria-label="Language switcher"
      className="flex shrink-0 items-center gap-4"
    >
      {LOCALE_OPTIONS.map((option) => {
        const isActive =
          option.code === 'ar-EG'
            ? isArabicLocale(effectiveLocale)
            : !isArabicLocale(effectiveLocale);
        const href = buildLocaleHref(pathname, option.code, searchString);

        return (
          <a
            key={option.code}
            href={href}
            lang={option.lang}
            dir={option.dir}
            hrefLang={option.code}
            aria-current={isActive ? 'true' : undefined}
            className={[
              'rounded-[2px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
              isActive
                ? 'font-bold text-chrome-text'
                : 'font-normal text-chrome-muted hover:text-chrome-text',
            ].join(' ')}
          >
            {option.label}
          </a>
        );
      })}
    </nav>
  );
};

const LanguageSwitcherWithSearch = ({
  currentLocale,
}: {
  currentLocale: string;
}): JSX.Element => {
  const searchParams = useSearchParams();
  return (
    <LanguageSwitcherLinks
      currentLocale={currentLocale}
      searchString={searchParams?.toString() ?? ''}
    />
  );
};

export interface UtilityBarClientProps {
  fields: UtilityBarFields;
  renderingId?: string;
  styles?: string;
  isEditing: boolean;
  currentLocale: string;
}

export default function UtilityBarClient({
  fields,
  renderingId,
  styles,
  isEditing,
  currentLocale,
}: UtilityBarClientProps): JSX.Element {
  const hotlineField = fields?.HotlineLabel;
  const hotlineRaw = hotlineField?.value ? String(hotlineField.value) : '';
  const hotlineDisplay = formatHotlineLabel(hotlineRaw);
  const showHotline = Boolean(hotlineDisplay) || isEditing;

  const showLanguageSwitcher = isShowLanguageSwitcherEnabled(
    fields?.ShowLanguageSwitcher
  );

  const navItems = useMemo(() => fields?.items ?? [], [fields?.items]);
  const componentStyles =
    `component utility-bar w-full bg-chrome-bg text-chrome-text ${styles ?? ''}`.trim();

  return (
    <div
      id={renderingId}
      className={componentStyles}
      data-component="UtilityBar"
    >
      <div className="container-page flex min-h-9 flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2 text-[12px] leading-[1.4]">
        {/* Start: Admissions hotline notice + audience quick links */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-start">
          {showHotline && (
            <span className="font-normal text-chrome-muted">
              {isEditing || hotlineRaw.length <= HOTLINE_MAX_LENGTH ? (
                <Text field={hotlineField} />
              ) : (
                hotlineDisplay
              )}
            </span>
          )}

          {navItems.length > 0 && (
            <nav aria-label="Audience quick links" className="flex flex-wrap items-center">
              <ul className="m-0 flex list-none flex-wrap items-center gap-x-2 gap-y-1 p-0">
                {navItems.map((item, index) => {
                  const label = getNavItemLabel(item);
                  const linkField = resolveNavItemLink(item);
                  const labelField = item.fields?.Label;
                  const showLeadingDot = showHotline || index > 0;

                  if (!label && !linkField && !isEditing) {
                    return null;
                  }

                  return (
                    <li
                      key={item.id}
                      className="inline-flex items-center gap-2"
                    >
                      {showLeadingDot && (
                        <span
                          aria-hidden="true"
                          className="select-none text-chrome-muted"
                        >
                          ·
                        </span>
                      )}

                      {linkField ? (
                        <CompatibleLink
                          field={linkField}
                          editable={isEditing}
                          className="rounded-[2px] text-chrome-muted transition-colors hover:text-chrome-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                        >
                          {labelField?.value || isEditing ? (
                            <Text field={labelField} />
                          ) : (
                            label
                          )}
                        </CompatibleLink>
                      ) : (
                        <span className="text-chrome-muted">
                          {labelField?.value || isEditing ? (
                            <Text field={labelField} />
                          ) : (
                            label
                          )}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </nav>
          )}
        </div>

        {/* End: Bilingual language switcher */}
        {showLanguageSwitcher && (
          <Suspense
            fallback={
              <LanguageSwitcherLinks
                currentLocale={currentLocale}
                searchString=""
              />
            }
          >
            <LanguageSwitcherWithSearch currentLocale={currentLocale} />
          </Suspense>
        )}
      </div>
    </div>
  );
}
