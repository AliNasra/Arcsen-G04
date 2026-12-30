'use client';

import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import {
  useSitecore,
  withDatasourceCheck,
  type ComponentParams,
} from '@sitecore-content-sdk/nextjs';
import { useMessages, useLocale } from 'next-intl';
import client from 'src/lib/sitecore-client';
import {
  Default as DefaultCard,
  Featured as FeaturedCard,
  Horizontal as HorizontalCard,
  TextOnly as TextOnlyCard,
} from '../Card/Card';
import {
  type CardGalleryFields,
  type CardGalleryProps,
  type EntityItem,
  type ExtendedReferencedItem,
  type MessagesMap,
  lookupMessage,
  getRefLabel,
  isDroplinkFieldValue,
  extractDroplinkLabels,
  humanizeFieldKey,
  normalizeToken,
  buildCardFields,
} from './CardGallery.props';
import styles from './CardGallery.module.css';

function safeText(val: unknown): string {
  if (typeof val === 'string') return val;
  if (typeof val === 'number') return String(val);
  return '';
}

function getItemTitle(item: EntityItem): string {
  return (
    safeText(item.fields?.Title?.value) ||
    safeText(item.displayName) ||
    safeText(item.name)
  );
}

function useIsRtl(): boolean {
  const { page } = useSitecore();
  const intlLocale = useLocale();
  const activeLocale = (page?.locale || intlLocale || '').toLowerCase();
  return activeLocale === 'ar-eg' || activeLocale.startsWith('ar');
}

/**
 * Fetches the active Sitecore locale dictionary directly via Sitecore client
 * when Sitecore Pages switches language (e.g. ar-EG) while next-intl holds en.
 */
function useActiveDictionary(): MessagesMap {
  const { page } = useSitecore();
  const intlLocale = useLocale();
  const messages = useMessages() as MessagesMap;
  const [liveDict, setLiveDict] = useState<MessagesMap>({});

  const targetLocale = page?.locale || intlLocale || 'en';
  const siteName =
    (page?.layout?.sitecore?.context as { site?: { name?: string } } | undefined)?.site
      ?.name || 'chu';

  useEffect(() => {
    if (!targetLocale || targetLocale.toLowerCase() === intlLocale.toLowerCase()) {
      setLiveDict({});
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        let dict = await client.getDictionary({ locale: targetLocale, site: siteName });
        if ((!dict || Object.keys(dict).length === 0) && targetLocale.includes('-')) {
          dict = await client.getDictionary({
            locale: targetLocale.split('-')[0],
            site: siteName,
          });
        }
        if (!cancelled && dict && typeof dict === 'object') {
          const raw = dict as Record<string, unknown>;
          const unwrapped =
            raw[siteName] && typeof raw[siteName] === 'object'
              ? (raw[siteName] as MessagesMap)
              : (raw as MessagesMap);
          setLiveDict(unwrapped);
        }
      } catch {
        // Fall back to next-intl messages
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [targetLocale, intlLocale, siteName]);

  return useMemo<MessagesMap>(() => {
    const contextDict = (
      page?.layout?.sitecore?.context as { dictionary?: MessagesMap } | undefined
    )?.dictionary;
    return {
      ...messages,
      ...(contextDict || {}),
      ...liveDict,
    };
  }, [messages, page, liveDict]);
}

function useGalleryItems(fields: CardGalleryFields, params: ComponentParams): EntityItem[] {
  const { page } = useSitecore();

  return useMemo(() => {
    const rawItems: EntityItem[] =
      Array.isArray(fields?.Items) && fields.Items.length > 0
        ? fields.Items
        : Array.isArray(fields?.items)
          ? fields.items
          : [];

    const routeFields = page?.layout?.sitecore?.route?.fields as
      | {
          DataSource?: {
            id?: string;
            name?: string;
            displayName?: string;
            fields?: { Title?: { value?: string } };
          };
        }
      | undefined;

    const currentEntity = routeFields?.DataSource;
    const filterByCurrent = params?.FilterByCurrentEntity === '1';

    let scoped = rawItems;

    if (filterByCurrent && currentEntity) {
      const currentId = currentEntity.id?.replace(/[{}]/g, '').toLowerCase();
      const currentName = normalizeToken(
        safeText(currentEntity.fields?.Title?.value) ||
          safeText(currentEntity.displayName) ||
          safeText(currentEntity.name)
      );

      scoped = rawItems.filter((item) => {
        const itemId = item.id?.replace(/[{}]/g, '').toLowerCase();
        if (currentId && itemId && currentId === itemId) return false;

        if (!currentName) return true;
        const f = item.fields;
        if (!f) return false;

        return Object.values(f).some((fieldVal) => {
          if (!isDroplinkFieldValue(fieldVal)) return false;
          const refs = Array.isArray(fieldVal) ? fieldVal : [fieldVal];
          return refs.some((ref) => {
            const refObj = ref as ExtendedReferencedItem;
            const refId = refObj?.id?.replace(/[{}]/g, '').toLowerCase();
            if (currentId && refId && currentId === refId) return true;
            return normalizeToken(getRefLabel(refObj)) === currentName;
          });
        });
      });
    }

    const maxItems = Number(params?.MaxItems);
    if (!Number.isNaN(maxItems) && maxItems > 0) {
      scoped = scoped.slice(0, maxItems);
    }

    return scoped;
  }, [fields, params, page]);
}

/** Discovers all Droplink / reference fields dynamically and resolves <Object>.<Field> dictionary keys */
function useDiscoveredDroplinkFacets(items: EntityItem[], enabled: boolean) {
  return useMemo(() => {
    if (!enabled || items.length === 0) return [];

    const fieldMap = new Map<
      string,
      { options: Map<string, string>; templateNames: Set<string> }
    >();

    for (const item of items) {
      if (!item.fields || typeof item.fields !== 'object') continue;

      const cleanTemplate = (item.templateName || '')
        .replace(/Page$|Item$/i, '')
        .trim();

      for (const [fieldKey, fieldValue] of Object.entries(item.fields)) {
        if (!isDroplinkFieldValue(fieldValue)) continue;

        const labels = extractDroplinkLabels(fieldValue);
        if (labels.length === 0) continue;

        if (!fieldMap.has(fieldKey)) {
          fieldMap.set(fieldKey, {
            options: new Map<string, string>(),
            templateNames: new Set<string>(),
          });
        }
        const entry = fieldMap.get(fieldKey)!;
        if (cleanTemplate) {
          entry.templateNames.add(cleanTemplate);
        }
        for (const label of labels) {
          entry.options.set(normalizeToken(label), label);
        }
      }
    }

    return Array.from(fieldMap.entries())
      .map(([fieldKey, { options, templateNames }]) => {
        const suffixMatch = fieldKey.match(/([A-Z][a-z0-9]+)$/);
        const suffix = suffixMatch ? suffixMatch[1] : fieldKey;

        const templateKeys = Array.from(templateNames).flatMap((tpl) => [
          `${tpl}.${fieldKey}`,
          `${tpl}.Label.${fieldKey}`,
          `${tpl}.Meta.${fieldKey}`,
        ]);

        return {
          fieldKey,
          queryKey: fieldKey.charAt(0).toLowerCase() + fieldKey.slice(1),
          dictKeys: [
            ...templateKeys,
            `Program.${fieldKey}`,
            `Course.${fieldKey}`,
            `Event.${fieldKey}`,
            `News.${fieldKey}`,
            `FAQ.${fieldKey}`,
            `Finder.Label.${fieldKey}`,
            `Finder.Label.${suffix}OfStudy`,
            `Program.Meta.${fieldKey}`,
            `Program.Meta.${suffix}`,
            `Event.Label.${fieldKey}`,
            `Event.Label.OrganisedBy`,
            `Filter.${fieldKey}`,
            `Common.${fieldKey}`,
          ],
          fallbackLabel: humanizeFieldKey(fieldKey),
          options: Array.from(options.entries()).map(([token, label]) => ({
            token,
            label,
          })),
        };
      })
      .filter((f) => f.options.length > 0);
  }, [items, enabled]);
}

/** 1. DirectoryGrid — 100% Dynamic Droplink Filters + <Object>.<Field> Dictionary + RTL */
const DirectoryGridBase = ({ rendering, params, fields }: CardGalleryProps) => {
  const { page } = useSitecore();
  const isRtl = useIsRtl();
  const items = useGalleryItems(fields, params);
  const mergedMessages = useActiveDictionary();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const cardRendering = useMemo(
    () => ({ ...rendering, uid: undefined }),
    [rendering]
  );

  const t = (key: string, fallback: string) =>
    lookupMessage(mergedMessages, key) || fallback;

  const resolveFacetHeading = (
    fieldKey: string,
    dictKeys: string[],
    fallbackLabel: string
  ) => {
    for (const key of dictKeys) {
      if (key === 'Event.Label.OrganisedBy' && !/organiz|organis/i.test(fieldKey)) {
        continue;
      }
      const found = lookupMessage(mergedMessages, key);
      if (found) return found;
    }
    return fallbackLabel;
  };

  const isEditing = Boolean(page?.mode?.isEditing);
  const showSearch = params?.ShowSearch === '1';
  const showFilters = params?.ShowFilters === '1';
  const isTextOnly = (params?.CardStyle || '').toLowerCase() === 'textonly';

  const [query, setQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [selectedFacets, setSelectedFacets] = useState<Record<string, string[]>>({});
  const [pageIndex, setPageIndex] = useState(1);
  const pageSize = Number(params?.PageSize) > 0 ? Number(params.PageSize) : 6;

  const availableFacets = useDiscoveredDroplinkFacets(items, showFilters);

  useEffect(() => {
    if (isEditing || !searchParams || availableFacets.length === 0) return;
    const initial: Record<string, string[]> = {};
    for (const facet of availableFacets) {
      const paramVal = searchParams.get(facet.queryKey);
      if (paramVal) {
        initial[facet.fieldKey] = paramVal.split(',').map(normalizeToken);
      }
    }
    const qParam = searchParams.get('q');
    if (qParam) setQuery(qParam);
    if (Object.keys(initial).length > 0) setSelectedFacets(initial);
  }, [searchParams, isEditing, availableFacets]);

  const filteredItems = useMemo(() => {
    const q = normalizeToken(query);
    const hasActiveFacets = Object.values(selectedFacets).some((arr) => arr && arr.length > 0);

    const matching =
      !q && !hasActiveFacets
        ? [...items]
        : items.filter((item) => {
            if (q) {
              const title = normalizeToken(getItemTitle(item));
              const sub = normalizeToken(safeText(item.fields?.CardSubtitle?.value));
              const code = normalizeToken(safeText(item.fields?.CourseCode?.value));
              if (!title.includes(q) && !sub.includes(q) && !code.includes(q)) return false;
            }
            for (const [fieldKey, selectedTokens] of Object.entries(selectedFacets)) {
              if (!selectedTokens || selectedTokens.length === 0) continue;
              const itemTokens = extractDroplinkLabels(item.fields?.[fieldKey]).map(
                normalizeToken
              );
              const matchesFacet = selectedTokens.some((tok) => itemTokens.includes(tok));
              if (!matchesFacet) return false;
            }
            return true;
          });

    return matching.sort((a, b) => {
      const titleA = getItemTitle(a);
      const titleB = getItemTitle(b);
      return sortOrder === 'asc'
        ? titleA.localeCompare(titleB, isRtl ? 'ar' : undefined)
        : titleB.localeCompare(titleA, isRtl ? 'ar' : undefined);
    });
  }, [items, query, selectedFacets, sortOrder, isRtl]);

  const hasSidebar = showFilters && availableFacets.length > 0;
  const shouldPaginate = hasSidebar || showSearch;
  const totalPages = shouldPaginate ? Math.max(1, Math.ceil(filteredItems.length / pageSize)) : 1;
  const safePage = Math.min(pageIndex, totalPages);
  const displayItems = shouldPaginate
    ? filteredItems.slice((safePage - 1) * pageSize, safePage * pageSize)
    : filteredItems;

  const toggleFacetOption = (fieldKey: string, token: string) => {
    setPageIndex(1);
    setSelectedFacets((prev) => {
      const current = prev[fieldKey] || [];
      const next = current.includes(token)
        ? current.filter((x) => x !== token)
        : [...current, token];
      return { ...prev, [fieldKey]: next };
    });
  };

  const clearAll = () => {
    setQuery('');
    setSelectedFacets({});
    setPageIndex(1);
    if (!isEditing && pathname) router.replace(pathname);
  };

  const gridVariantClass =
    params?.Columns === '4'
      ? styles.cardsGridFour
      : params?.Columns === '2'
        ? styles.cardsGridTwo
        : styles.cardsGridDefault;

  return (
    <section
      dir={isRtl ? 'rtl' : 'ltr'}
      className={`section-band ${styles.gallerySection}`}
    >
      <div className={`container-page ${styles.galleryContainer}`}>
        <div
          className={`${styles.galleryLayout} ${
            hasSidebar ? styles.galleryLayoutWithSidebar : ''
          } ${isEditing ? 'pointer-events-none select-none' : ''}`}
        >
          {/* SIDEBAR: Auto-Discovered Droplink Filters */}
          {hasSidebar && (
            <aside className={styles.filterSidebar}>
              <div className={styles.filterHeader}>
                <h2 className={styles.filterTitle}>
                  {t('Finder.Heading.Filters', 'Filters')}
                </h2>
                <button
                  type="button"
                  onClick={clearAll}
                  className="cursor-pointer text-xs font-semibold text-primary underline hover:text-primary-hover"
                >
                  {t('Common.ClearAll', 'Clear all')}
                </button>
              </div>

              <div>
                {availableFacets.map((facet) => (
                  <fieldset key={facet.fieldKey} className={styles.facetGroup}>
                    <legend className={styles.facetLegend}>
                      {resolveFacetHeading(
                        facet.fieldKey,
                        facet.dictKeys,
                        facet.fallbackLabel
                      )}
                    </legend>
                    <div className="space-y-1.5">
                      {facet.options.map((opt) => {
                        const checked = (selectedFacets[facet.fieldKey] || []).includes(
                          opt.token
                        );
                        return (
                          <label key={opt.token} className={styles.facetOption}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleFacetOption(facet.fieldKey, opt.token)}
                              className={styles.facetCheckbox}
                            />
                            <span>{opt.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                ))}
              </div>
            </aside>
          )}

          {/* MAIN AREA: Top Search + Results */}
          <div className={styles.resultsPane}>
            {showSearch && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setPageIndex(1);
                }}
                autoComplete="off"
                className="mb-6 flex flex-col gap-2 sm:flex-row"
              >
                <input
                  type="text"
                  name="chu-program-search"
                  autoComplete="off"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPageIndex(1);
                  }}
                  placeholder={t(
                    'Finder.SearchPlaceholder',
                    'Search programs, e.g. software engineering'
                  )}
                  className="input-field flex-1 rounded-lg bg-surface"
                />
                <button type="submit" className="btn-accent shrink-0 rounded-lg">
                  {t('Common.Search', 'Search')}
                </button>
              </form>
            )}

            {shouldPaginate && (
              <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-3 text-xs text-ink-muted">
                <p>
                  {t('Finder.ShowingCount', 'Showing {0} of {1} programs')
                    .replace('{0}', String(displayItems.length))
                    .replace('{1}', String(filteredItems.length))}
                </p>
                <div className="flex items-center gap-2">
                  <label htmlFor="chu-gallery-sort" className="font-medium">
                    {t('Finder.SortBy', 'Sort by')}
                  </label>
                  <select
                    id="chu-gallery-sort"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value as 'asc' | 'desc')}
                    className="h-[36px] rounded-lg border border-border bg-surface px-2.5 text-xs font-semibold text-ink"
                  >
                    <option value="asc">{t('Finder.Sort.AToZ', 'A to Z')}</option>
                    <option value="desc">{t('Finder.Sort.ZToA', 'Z – A')}</option>
                  </select>
                </div>
              </div>
            )}

            <div className={`${styles.cardsGrid} ${gridVariantClass}`}>
              {displayItems.map((item, idx) =>
                isTextOnly ? (
                  <TextOnlyCard
                    key={item.id || `gallery-text-${idx}`}
                    rendering={cardRendering}
                    params={params}
                    fields={buildCardFields(item, fields?.CardLink)}
                    templateName={item.templateName}
                  />
                ) : (
                  <DefaultCard
                    key={item.id || `gallery-item-${idx}`}
                    rendering={cardRendering}
                    params={params}
                    fields={buildCardFields(item, fields?.CardLink)}
                    templateName={item.templateName}
                  />
                )
              )}
            </div>

            {totalPages > 1 && (
              <nav aria-label="Pagination" className="mt-10 flex flex-wrap items-center justify-center gap-2">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setPageIndex(num)}
                    className={`flex h-9 min-w-[36px] cursor-pointer items-center justify-center rounded-lg border px-3 text-xs font-semibold transition-colors ${
                      num === safePage
                        ? 'border-primary bg-primary text-surface'
                        : 'border-border bg-surface text-ink hover:bg-surface-subtle'
                    }`}
                  >
                    {num}
                  </button>
                ))}
                {safePage < totalPages && (
                  <button
                    type="button"
                    onClick={() => setPageIndex((p) => Math.min(totalPages, p + 1))}
                    className="btn-outline h-9 gap-1.5 rounded-lg bg-surface px-3 py-0 text-xs"
                  >
                    <span>{t('Common.Next', 'Next')}</span>
                    <span aria-hidden="true">{isRtl ? '←' : '→'}</span>
                  </button>
                )}
              </nav>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

/** 2. FilterTabsWithSpotlight — Prioritizes TabField / Faculty / Category + Centered Full-Width Spread */
const FilterTabsWithSpotlightBase = ({
  rendering,
  params,
  fields,
}: CardGalleryProps) => {
  const { page } = useSitecore();
  const isRtl = useIsRtl();
  const items = useGalleryItems(fields, params);
  const mergedMessages = useActiveDictionary();
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const isEditing = Boolean(page?.mode?.isEditing);

  const cardRendering = useMemo(
    () => ({ ...rendering, uid: undefined }),
    [rendering]
  );

  const allLabel = lookupMessage(mergedMessages, 'Filter.All') || 'All';

  const discoveredFacets = useDiscoveredDroplinkFacets(items, true);
  const preferredTabField = (params?.TabField || '').trim().toLowerCase();
  const primaryTabFacet =
    (preferredTabField
      ? discoveredFacets.find((f) => f.fieldKey.toLowerCase() === preferredTabField)
      : undefined) ||
    discoveredFacets.find((f) =>
      /^(faculty|category|eventtype|newscategory)$/i.test(f.fieldKey)
    ) ||
    discoveredFacets[0];
  const categories = primaryTabFacet?.options || [];

  const featuredItem = useMemo(
    () => items.find((i) => Boolean(i.fields?.IsFeatured?.value)),
    [items]
  );

  const visibleItems = useMemo(() => {
    return items.filter((item) => {
      if (featuredItem && item.id && item.id === featuredItem.id) return false;
      if (activeCategory === 'all' || !primaryTabFacet) return true;
      const itemTokens = extractDroplinkLabels(
        item.fields?.[primaryTabFacet.fieldKey]
      ).map(normalizeToken);
      return itemTokens.includes(activeCategory);
    });
  }, [items, featuredItem, activeCategory, primaryTabFacet]);

  return (
    <section
      dir={isRtl ? 'rtl' : 'ltr'}
      className={`section-band ${styles.gallerySection}`}
    >
      <div
        className={`container-page ${styles.galleryContainer} ${
          isEditing ? 'pointer-events-none select-none' : ''
        }`}
      >
        {categories.length > 0 && (
          <div className={styles.tabsBar}>
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className={`cursor-pointer rounded-lg border px-4 py-2 text-xs font-semibold transition-colors ${
                activeCategory === 'all'
                  ? 'border-primary bg-primary text-surface'
                  : 'border-border bg-surface text-ink hover:bg-surface-subtle'
              }`}
            >
              {allLabel}
            </button>
            {categories.map((cat) => (
              <button
                key={cat.token}
                type="button"
                onClick={() => setActiveCategory(cat.token)}
                className={`cursor-pointer rounded-lg border px-4 py-2 text-xs font-semibold transition-colors ${
                  activeCategory === cat.token
                    ? 'border-primary bg-primary text-surface'
                    : 'border-border bg-surface text-ink hover:bg-surface-subtle'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        )}

        {featuredItem && activeCategory === 'all' && (
          <div className="mb-8">
            <FeaturedCard
              rendering={cardRendering}
              params={params}
              fields={buildCardFields(featuredItem, fields?.CardLink)}
              templateName={featuredItem.templateName}
            />
          </div>
        )}

        <div className={styles.resultsPane}>
          <div className={`${styles.cardsGrid} ${styles.cardsGridDefault}`}>
            {visibleItems.map((item, idx) => (
              <TextOnlyCard
                key={item.id || `spotlight-item-${idx}`}
                rendering={cardRendering}
                params={params}
                fields={buildCardFields(item, fields?.CardLink)}
                templateName={item.templateName}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

/** 3. HorizontalRowList — RTL-Aware Stacked Horizontal Rows */
const HorizontalRowListBase = ({ rendering, params, fields }: CardGalleryProps) => {
  const { page } = useSitecore();
  const isRtl = useIsRtl();
  const items = useGalleryItems(fields, params);
  const isEditing = Boolean(page?.mode?.isEditing);

  const cardRendering = useMemo(
    () => ({ ...rendering, uid: undefined }),
    [rendering]
  );

  return (
    <section
      dir={isRtl ? 'rtl' : 'ltr'}
      className={`section-band ${styles.gallerySection}`}
    >
      <div
        className={`container-page ${styles.galleryContainer} flex flex-col gap-4 ${
          isEditing ? 'pointer-events-none select-none' : ''
        }`}
      >
        {items.map((item, idx) => (
          <HorizontalCard
            key={item.id || `row-item-${idx}`}
            rendering={cardRendering}
            params={params}
            fields={buildCardFields(item, fields?.CardLink)}
            templateName={item.templateName}
          />
        ))}
      </div>
    </section>
  );
};

export const DirectoryGrid = withDatasourceCheck()<CardGalleryProps>(DirectoryGridBase);
export const FilterTabsWithSpotlight = withDatasourceCheck()<CardGalleryProps>(
  FilterTabsWithSpotlightBase
);
export const HorizontalRowList = withDatasourceCheck()<CardGalleryProps>(
  HorizontalRowListBase
);

export const Default = DirectoryGrid;