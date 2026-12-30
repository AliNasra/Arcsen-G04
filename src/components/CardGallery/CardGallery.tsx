'use client';

import React, {
  Suspense,
  useMemo,
  useState,
  useEffect,
  useCallback,
} from 'react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import {
  useSitecore,
  type ComponentParams,
  type ComponentRendering,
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
  safeText,
  normalizeId,
  normalizeToken,
  humanizeFieldKey,
  getItemTitle,
  lookupMessage,
  getRefLabel,
  isDroplinkFieldValue,
  extractDroplinkLabels,
  resolveCardableChildren,
  buildCardFields,
} from './CardGallery.props';
import styles from './CardGallery.module.css';

interface DiscoveredFacet {
  fieldKey: string;
  queryKey: string;
  dictKeys: string[];
  fallbackLabel: string;
  options: Array<{ token: string; label: string }>;
}

function useGalleryContext() {
  const { page } = useSitecore();
  const intlLocale = useLocale();
  const messages = useMessages() as MessagesMap;
  const [liveDictState, setLiveDictState] = useState<{
    locale: string;
    data: MessagesMap;
  }>({ locale: '', data: {} });

  const targetLocale = page?.locale || intlLocale || 'en';
  const needsLiveFetch =
    Boolean(targetLocale) &&
    targetLocale.toLowerCase() !== intlLocale.toLowerCase();
  const isRtl = targetLocale.toLowerCase().startsWith('ar');
  const isEditing = Boolean(page?.mode?.isEditing);
  const siteName =
    (page?.layout?.sitecore?.context as { site?: { name?: string } } | undefined)?.site
      ?.name || 'chu';

  useEffect(() => {
    if (!needsLiveFetch) return;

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
          setLiveDictState({ locale: targetLocale, data: unwrapped });
        }
      } catch {
        // Fall back to next-intl messages
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [needsLiveFetch, targetLocale, siteName]);

  const dictionary = useMemo<MessagesMap>(() => {
    const contextDict = (
      page?.layout?.sitecore?.context as { dictionary?: MessagesMap } | undefined
    )?.dictionary;
    const activeLiveDict =
      needsLiveFetch && liveDictState.locale === targetLocale
        ? liveDictState.data
        : {};
    return {
      ...messages,
      ...(contextDict || {}),
      ...activeLiveDict,
    };
  }, [messages, page, needsLiveFetch, liveDictState, targetLocale]);

  const t = useCallback(
    (key: string, fallback: string) => lookupMessage(dictionary, key) || fallback,
    [dictionary]
  );

  return { page, isRtl, isEditing, dictionary, t };
}

function useGalleryItems(
  fields: CardGalleryFields | undefined,
  rendering: (ComponentRendering & { fields?: CardGalleryFields }) | undefined,
  params: ComponentParams
): EntityItem[] {
  const { page } = useSitecore();

  return useMemo(() => {
    let scoped = resolveCardableChildren(fields, rendering);

    const currentEntity = (
      page?.layout?.sitecore?.route?.fields as
        | {
            DataSource?: {
              id?: string;
              name?: string;
              displayName?: string;
              fields?: { Title?: { value?: string } };
            };
          }
        | undefined
    )?.DataSource;

    if (params?.FilterByCurrentEntity === '1' && currentEntity) {
      const currentId = normalizeId(currentEntity.id);
      const currentName = normalizeToken(
        safeText(currentEntity.fields?.Title?.value) ||
          safeText(currentEntity.displayName) ||
          safeText(currentEntity.name)
      );

      scoped = scoped.filter((item) => {
        const itemId = normalizeId(item.id);
        if (currentId && itemId && currentId === itemId) return false;
        if (!currentName) return true;
        if (!item.fields) return false;

        return Object.values(item.fields).some((fieldVal) => {
          if (!isDroplinkFieldValue(fieldVal)) return false;
          const refs = Array.isArray(fieldVal) ? fieldVal : [fieldVal];
          return refs.some((ref) => {
            const refObj = ref as ExtendedReferencedItem;
            const refId = normalizeId(refObj?.id);
            return (
              (Boolean(currentId && refId) && currentId === refId) ||
              normalizeToken(getRefLabel(refObj)) === currentName
            );
          });
        });
      });
    }

    const maxItems = Number(params?.MaxItems);
    if (!Number.isNaN(maxItems) && maxItems > 0) {
      scoped = scoped.slice(0, maxItems);
    }

    return scoped;
  }, [fields, rendering, params, page]);
}

function useDiscoveredDroplinkFacets(
  items: EntityItem[],
  enabled: boolean
): DiscoveredFacet[] {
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

        let entry = fieldMap.get(fieldKey);
        if (!entry) {
          entry = { options: new Map(), templateNames: new Set() };
          fieldMap.set(fieldKey, entry);
        }
        if (cleanTemplate) entry.templateNames.add(cleanTemplate);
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

const DirectoryGridBase = ({ rendering, params, fields }: CardGalleryProps) => {
  const { isRtl, isEditing, dictionary, t } = useGalleryContext();
  const items = useGalleryItems(fields, rendering, params);
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const sharedCardLink = fields?.CardLink ?? rendering?.fields?.CardLink;
  const cardRendering = useMemo(() => ({ ...rendering, uid: undefined }), [rendering]);

  const showSearch = params?.ShowSearch === '1';
  const showFilters = params?.ShowFilters === '1';
  const isTextOnly = (params?.CardStyle || '').toLowerCase() === 'textonly';
  const pageSize = Number(params?.PageSize) > 0 ? Number(params.PageSize) : 6;

  const [queryOverride, setQueryOverride] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [facetsOverride, setFacetsOverride] = useState<Record<string, string[]> | null>(
    null
  );
  const [pageIndex, setPageIndex] = useState(1);

  const availableFacets = useDiscoveredDroplinkFacets(items, showFilters);

  const resolveFacetHeading = useCallback(
    (facet: DiscoveredFacet) => {
      for (const key of facet.dictKeys) {
        if (
          key === 'Event.Label.OrganisedBy' &&
          !/organiz|organis/i.test(facet.fieldKey)
        ) {
          continue;
        }
        const found = lookupMessage(dictionary, key);
        if (found) return found;
      }
      return facet.fallbackLabel;
    },
    [dictionary]
  );

  const urlQuery = useMemo(
    () => (!isEditing && searchParams ? searchParams.get('q') || '' : ''),
    [isEditing, searchParams]
  );

  const urlFacets = useMemo<Record<string, string[]>>(() => {
    if (isEditing || !searchParams || availableFacets.length === 0) return {};
    const initial: Record<string, string[]> = {};
    for (const facet of availableFacets) {
      const paramVal = searchParams.get(facet.queryKey);
      if (paramVal) {
        initial[facet.fieldKey] = paramVal.split(',').map(normalizeToken);
      }
    }
    return initial;
  }, [isEditing, searchParams, availableFacets]);

  const query = queryOverride !== null ? queryOverride : urlQuery;
  const selectedFacets = facetsOverride !== null ? facetsOverride : urlFacets;

  const filteredItems = useMemo(() => {
    const q = normalizeToken(query);
    const activeFacetEntries = Object.entries(selectedFacets).filter(
      ([, tokens]) => tokens && tokens.length > 0
    );

    const matching =
      !q && activeFacetEntries.length === 0
        ? [...items]
        : items.filter((item) => {
            if (q) {
              const title = normalizeToken(getItemTitle(item));
              const sub = normalizeToken(safeText(item.fields?.CardSubtitle?.value));
              const code = normalizeToken(safeText(item.fields?.CourseCode?.value));
              if (!title.includes(q) && !sub.includes(q) && !code.includes(q)) {
                return false;
              }
            }

            for (const [fieldKey, selectedTokens] of activeFacetEntries) {
              const itemTokens = extractDroplinkLabels(item.fields?.[fieldKey]).map(
                normalizeToken
              );
              if (!selectedTokens.some((tok) => itemTokens.includes(tok))) {
                return false;
              }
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
  const totalPages = shouldPaginate
    ? Math.max(1, Math.ceil(filteredItems.length / pageSize))
    : 1;
  const safePage = Math.min(pageIndex, totalPages);
  const displayItems = shouldPaginate
    ? filteredItems.slice((safePage - 1) * pageSize, safePage * pageSize)
    : filteredItems;

  const toggleFacetOption = (fieldKey: string, token: string) => {
    setPageIndex(1);
    setFacetsOverride((prev) => {
      const base = prev !== null ? prev : urlFacets;
      const current = base[fieldKey] || [];
      const next = current.includes(token)
        ? current.filter((x) => x !== token)
        : [...current, token];
      return { ...base, [fieldKey]: next };
    });
  };

  const clearAll = () => {
    setQueryOverride('');
    setFacetsOverride({});
    setPageIndex(1);
    if (!isEditing && pathname) router.replace(pathname);
  };

  const gridVariantClass =
    params?.Columns === '4'
      ? styles.cardsGridFour
      : params?.Columns === '2'
        ? styles.cardsGridTwo
        : styles.cardsGridDefault;

  const CardComponent = isTextOnly ? TextOnlyCard : DefaultCard;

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
                      {resolveFacetHeading(facet)}
                    </legend>
                    <div className="space-y-1.5">
                      {facet.options.map((opt) => (
                        <label key={opt.token} className={styles.facetOption}>
                          <input
                            type="checkbox"
                            checked={(selectedFacets[facet.fieldKey] || []).includes(
                              opt.token
                            )}
                            onChange={() => toggleFacetOption(facet.fieldKey, opt.token)}
                            className={styles.facetCheckbox}
                          />
                          <span>{opt.label}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                ))}
              </div>
            </aside>
          )}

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
                    setQueryOverride(e.target.value);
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
              {displayItems.map((item, idx) => (
                <CardComponent
                  key={item.id || `gallery-item-${idx}`}
                  rendering={cardRendering}
                  params={params}
                  fields={buildCardFields(item, sharedCardLink)}
                  templateName={item.templateName}
                />
              ))}
            </div>

            {totalPages > 1 && (
              <nav
                aria-label="Pagination"
                className="mt-10 flex flex-wrap items-center justify-center gap-2"
              >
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

const FilterTabsWithSpotlightBase = ({
  rendering,
  params,
  fields,
}: CardGalleryProps) => {
  const { isRtl, isEditing, t } = useGalleryContext();
  const items = useGalleryItems(fields, rendering, params);
  const [activeCategory, setActiveCategory] = useState<string>('all');

  const sharedCardLink = fields?.CardLink ?? rendering?.fields?.CardLink;
  const cardRendering = useMemo(() => ({ ...rendering, uid: undefined }), [rendering]);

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

  const visibleItems = useMemo(
    () =>
      items.filter((item) => {
        if (featuredItem && item.id && item.id === featuredItem.id) return false;
        if (activeCategory === 'all' || !primaryTabFacet) return true;
        const itemTokens = extractDroplinkLabels(
          item.fields?.[primaryTabFacet.fieldKey]
        ).map(normalizeToken);
        return itemTokens.includes(activeCategory);
      }),
    [items, featuredItem, activeCategory, primaryTabFacet]
  );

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
              {t('Filter.All', 'All')}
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
              fields={buildCardFields(featuredItem, sharedCardLink)}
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
                fields={buildCardFields(item, sharedCardLink)}
                templateName={item.templateName}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

const HorizontalRowListBase = ({ rendering, params, fields }: CardGalleryProps) => {
  const { isRtl, isEditing } = useGalleryContext();
  const items = useGalleryItems(fields, rendering, params);

  const sharedCardLink = fields?.CardLink ?? rendering?.fields?.CardLink;
  const cardRendering = useMemo(() => ({ ...rendering, uid: undefined }), [rendering]);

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
            fields={buildCardFields(item, sharedCardLink)}
            templateName={item.templateName}
          />
        ))}
      </div>
    </section>
  );
};

export const DirectoryGrid = (props: CardGalleryProps) => (
  <Suspense fallback={null}>
    <DirectoryGridBase {...props} />
  </Suspense>
);

export const FilterTabsWithSpotlight = FilterTabsWithSpotlightBase;
export const HorizontalRowList = HorizontalRowListBase;

export const Default = DirectoryGrid;