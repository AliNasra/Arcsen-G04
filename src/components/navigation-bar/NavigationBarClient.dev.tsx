'use client';

import React, { JSX, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  FieldMetadata,
  LinkField,
  NextImage as ContentSdkImage,
  Text,
} from '@sitecore-content-sdk/nextjs';
import { CompatibleLink } from 'components/content-sdk/CompatibleLink';
import { NavigationBarFields, NavigationBarItem } from './navigation-bar.props';

const LOCALE_PREFIXES = ['en', 'en-eg', 'ar', 'ar-eg'];

export function normalizePath(href?: string | null): string {
  if (!href) return '';
  const withoutHash = href.split('#')[0] ?? '';
  const withoutQuery = withoutHash.split('?')[0] ?? '';
  if (!withoutQuery.startsWith('/')) return withoutQuery;

  const segments = withoutQuery.split('/').filter(Boolean);
  if (segments.length > 0 && LOCALE_PREFIXES.includes(segments[0].toLowerCase())) {
    segments.shift();
  }

  return segments.length > 0 ? `/${segments.join('/')}` : '/';
}

function isLinkActive(currentPath: string, targetHref?: string): boolean {
  if (!targetHref || !targetHref.startsWith('/')) return false;
  const normalizedCurrent = normalizePath(currentPath);
  const normalizedTarget = normalizePath(targetHref);
  if (normalizedTarget === '/') return normalizedCurrent === '/';
  return (
    normalizedCurrent === normalizedTarget ||
    normalizedCurrent.startsWith(`${normalizedTarget}/`)
  );
}

function getNavLabel(item: NavigationBarItem): string {
  return (
    item.fields?.Link?.value?.text ||
    item.fields?.Label?.value ||
    item.fields?.Title?.value ||
    item.fields?.Text?.value ||
    item.displayName ||
    item.name ||
    ''
  );
}

function resolveNavLink(item: NavigationBarItem): (LinkField & FieldMetadata) | undefined {
  const link = item.fields?.Link as (LinkField & FieldMetadata) | undefined;
  if (link?.value?.href || link?.metadata) {
    return link;
  }
  if (item.url) {
    return {
      value: {
        href: item.url,
        text: getNavLabel(item),
      },
    };
  }
  return undefined;
}

export interface NavigationBarClientProps {
  fields: NavigationBarFields;
  renderingId?: string;
  styles?: string;
  isEditing: boolean;
  isRtl: boolean;
}

export default function NavigationBarClient({
  fields,
  renderingId,
  styles,
  isEditing,
  isRtl,
}: NavigationBarClientProps): JSX.Element {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const navItems = useMemo(() => fields?.items ?? [], [fields?.items]);
  const logoField = fields?.Logo;
  const fallbackBrandTitle = isRtl ? 'جامعة أفق القاهرة' : 'Cairo Horizon University';
  const logoLinkField = (
    fields?.LogoLink?.value?.href
      ? fields.LogoLink
      : { value: { href: '/', text: fallbackBrandTitle } }
  ) as LinkField & FieldMetadata;

  const searchLinkField = fields?.SearchPageLink as (LinkField & FieldMetadata) | undefined;
  const primaryCtaField = fields?.PrimaryCta as (LinkField & FieldMetadata) | undefined;

  const hasLogoImage = Boolean(logoField?.value?.src);
  const showSearch = Boolean(searchLinkField?.value?.href) || isEditing;
  const showPrimaryCta = Boolean(primaryCtaField?.value?.href) || isEditing;

  const mobileMenuId = renderingId ? `${renderingId}-mobile-nav` : 'navigation-bar-mobile-nav';
  const componentStyles =
    `component navigation-bar sticky top-0 z-40 w-full border-b border-border bg-surface ${styles ?? ''}`.trim();

  const handleCloseMenu = () => setIsMobileMenuOpen(false);

  const brandContent =
    hasLogoImage || isEditing ? (
      <span className="inline-flex items-center gap-3">
        <ContentSdkImage
          field={logoField}
          className="h-9 w-auto max-w-[220px] object-contain"
        />
      </span>
    ) : (
      <span className="inline-flex items-center gap-3">
        <span
          aria-hidden="true"
          className="inline-block h-7 w-7 shrink-0 rounded-none border-b-2 border-accent bg-primary"
        />
        <span className="text-[1.0625rem] font-bold tracking-[-0.01em] text-ink">
          {logoLinkField.value?.text || fallbackBrandTitle}
        </span>
      </span>
    );

  return (
    <header
      id={renderingId}
      className={componentStyles}
      data-component="NavigationBar"
    >
      <div className="container-page flex min-h-[72px] items-center justify-between gap-6">
        {/* Start: Brand mark & wordmark */}
        <CompatibleLink
          field={logoLinkField}
          editable={isEditing && Boolean(fields?.LogoLink)}
          className="inline-flex shrink-0 items-center rounded-[2px] py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          onClick={handleCloseMenu}
        >
          {brandContent}
        </CompatibleLink>

        {/* Center: Desktop primary navigation */}
        {navItems.length > 0 && (
          <nav
            aria-label="Primary navigation"
            className="hidden items-center lg:flex"
          >
            <ul className="m-0 flex list-none items-center gap-7 p-0">
              {navItems.map((item) => {
                const label = getNavLabel(item);
                const linkField = resolveNavLink(item);
                const labelField = item.fields?.Label;
                const active = isLinkActive(pathname ?? '', linkField?.value?.href);

                if (!label && !linkField && !isEditing) {
                  return null;
                }

                return (
                  <li key={item.id}>
                    {linkField ? (
                      <CompatibleLink
                        field={linkField}
                        editable={isEditing}
                        aria-current={active ? 'page' : undefined}
                        className={[
                          'inline-flex items-center border-b-2 pb-1 pt-1.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                          active
                            ? 'border-accent text-ink'
                            : 'border-transparent text-ink-muted hover:border-border hover:text-ink',
                        ].join(' ')}
                      >
                        {labelField?.value || isEditing ? (
                          <Text field={labelField} />
                        ) : (
                          label
                        )}
                      </CompatibleLink>
                    ) : (
                      <span className="inline-flex items-center py-2 text-sm font-semibold whitespace-nowrap text-ink-muted">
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

        {/* End: Search icon trigger, primary CTA, and mobile toggle */}
        <div className="flex shrink-0 items-center gap-3">
          {showSearch && searchLinkField && (
            <CompatibleLink
              field={searchLinkField}
              editable={isEditing}
              aria-label={searchLinkField.value?.text || (isRtl ? 'بحث' : 'Search')}
              className="inline-flex h-10 w-10 items-center justify-center rounded-[2px] border border-transparent text-ink transition-colors hover:border-border hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-primary"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="square"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </CompatibleLink>
          )}

          {showPrimaryCta && primaryCtaField && (
            <CompatibleLink
              field={primaryCtaField}
              editable={isEditing}
              className="btn-accent hidden px-6 whitespace-nowrap sm:inline-flex"
            >
              <span>{primaryCtaField.value?.text || (isRtl ? 'قدم الآن' : 'Apply now')}</span>
            </CompatibleLink>
          )}

          <button
            type="button"
            aria-expanded={isMobileMenuOpen}
            aria-controls={mobileMenuId}
            aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-[2px] border border-border bg-bg text-ink transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-primary lg:hidden"
          >
            {isMobileMenuOpen ? (
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                aria-hidden="true"
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            ) : (
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                aria-hidden="true"
              >
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile navigation panel */}
      {isMobileMenuOpen && (
        <div
          id={mobileMenuId}
          className="border-t border-border bg-surface lg:hidden"
        >
          <div className="container-page flex flex-col gap-4 py-4">
            {navItems.length > 0 && (
              <nav aria-label="Mobile primary navigation">
                <ul className="m-0 flex list-none flex-col p-0">
                  {navItems.map((item) => {
                    const label = getNavLabel(item);
                    const linkField = resolveNavLink(item);
                    const labelField = item.fields?.Label;
                    const active = isLinkActive(pathname ?? '', linkField?.value?.href);

                    if (!label && !linkField && !isEditing) {
                      return null;
                    }

                    return (
                      <li
                        key={item.id}
                        className="border-b border-border last:border-b-0"
                      >
                        {linkField ? (
                          <CompatibleLink
                            field={linkField}
                            editable={isEditing}
                            aria-current={active ? 'page' : undefined}
                            onClick={handleCloseMenu}
                            className={[
                              'flex items-center py-3 text-sm font-semibold transition-colors',
                              active
                                ? 'text-primary'
                                : 'text-ink-muted hover:text-ink',
                            ].join(' ')}
                          >
                            {labelField?.value || isEditing ? (
                              <Text field={labelField} />
                            ) : (
                              label
                            )}
                          </CompatibleLink>
                        ) : (
                          <span className="flex items-center py-3 text-sm font-semibold text-ink-muted">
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

            {showPrimaryCta && primaryCtaField && (
              <CompatibleLink
                field={primaryCtaField}
                editable={isEditing}
                onClick={handleCloseMenu}
                className="btn-accent w-full sm:hidden"
              >
                <span>{primaryCtaField.value?.text || (isRtl ? 'قدم الآن' : 'Apply now')}</span>
              </CompatibleLink>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
