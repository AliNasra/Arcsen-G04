'use client';

import { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import {
  Text,
  useSitecore,
  type ComponentParams,
  type ComponentRendering,
  type Field,
} from '@sitecore-content-sdk/nextjs';
import * as CardVariants from '../Card/Card';
import type {
  CardVariantName,
  CarouselBarFields,
  CarouselBarProps,
  CarouselChildItem,
  CarouselResolutionMode,
  EntityCarouselApiResponse,
} from './CarouselBar.props';
import styles from './CarouselBar.module.css';

type CardVariantComponent = typeof CardVariants.Default;

const ENTITY_CARD_LIMIT = 3;
const CLIENT_CACHE_TTL_MS = 30_000;
const GUID_REGEX = /[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}/gi;
const SINGLE_GUID_REGEX =
  /^\{?[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}\}?$/i;
const RESERVED_EXPORTS = new Set(['default', '__esModule']);
const CHROME_COMPONENT_NAMES = new Set([
  'carouselbar',
  'header',
  'footer',
  'navigation',
  'utilitybar',
  'linklist',
]);

const clientResponseCache = new Map<
  string,
  { expiresAt: number; data: EntityCarouselApiResponse }
>();

function readClientCache(key: string): EntityCarouselApiResponse | undefined {
  const cached = clientResponseCache.get(key);
  if (!cached) return undefined;
  if (cached.expiresAt <= Date.now()) {
    clientResponseCache.delete(key);
    return undefined;
  }
  return cached.data;
}

function writeClientCache(key: string, data: EntityCarouselApiResponse): void {
  clientResponseCache.set(key, {
    expiresAt: Date.now() + CLIENT_CACHE_TTL_MS,
    data,
  });
}

function normalizeKey(value: string): string {
  return value.replace(/[\s_-]+/g, '').toLowerCase();
}

const CARD_REGISTRY = (() => {
  const byExactName: Record<string, CardVariantComponent> = {};
  const byNormalizedKey: Record<string, CardVariantComponent> = {};
  const canonicalNameByKey: Record<string, CardVariantName> = {};

  for (const [exportName, exported] of Object.entries(CardVariants)) {
    if (
      RESERVED_EXPORTS.has(exportName) ||
      !/^[A-Z]/.test(exportName) ||
      typeof exported !== 'function'
    ) {
      continue;
    }
    const component = exported as CardVariantComponent;
    const key = normalizeKey(exportName);
    byExactName[exportName] = component;
    byNormalizedKey[key] = component;
    canonicalNameByKey[key] = exportName;
  }

  return {
    byExactName,
    byNormalizedKey,
    canonicalNameByKey,
    fallback:
      byExactName.Default ||
      Object.values(byExactName)[0] ||
      CardVariants.Default,
  };
})();

interface ParamItemShape {
  id?: string;
  name?: string;
  displayName?: string;
  fields?: {
    VariantName?: { value?: string };
    Name?: { value?: string };
    Title?: { value?: string };
  };
}

function extractObjectLabel(obj: ParamItemShape): string | undefined {
  return (
    obj.fields?.VariantName?.value ||
    obj.name ||
    obj.displayName ||
    obj.fields?.Name?.value ||
    obj.fields?.Title?.value ||
    obj.id ||
    undefined
  );
}

function extractParamString(raw: unknown): string | undefined {
  if (!raw) return undefined;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return undefined;
    if (trimmed.startsWith('{') && trimmed.endsWith('}') && trimmed.includes('"')) {
      try {
        return extractObjectLabel(JSON.parse(trimmed) as ParamItemShape);
      } catch {
        return trimmed;
      }
    }
    return trimmed;
  }
  if (typeof raw === 'object') {
    return extractObjectLabel(raw as ParamItemShape);
  }
  return undefined;
}

function resolveCardVariantName(raw: unknown): CardVariantName | undefined {
  const extracted = extractParamString(raw);
  if (!extracted || SINGLE_GUID_REGEX.test(extracted)) return undefined;
  return CARD_REGISTRY.canonicalNameByKey[normalizeKey(extracted)];
}

function resolveParam(
  paramsObj: Record<string, unknown> | undefined,
  key: string
): unknown {
  if (!paramsObj) return undefined;
  if (paramsObj[key] !== undefined) return paramsObj[key];
  const lower = key.toLowerCase();
  for (const [k, v] of Object.entries(paramsObj)) {
    if (k.toLowerCase() === lower) return v;
  }
  return undefined;
}

function hasFieldContent(field: Field<string> | undefined): boolean {
  if (!field) return false;
  if (typeof field.value === 'string') return field.value.trim().length > 0;
  return typeof field.value === 'number';
}

function isCardableItem(item: CarouselChildItem): boolean {
  return Boolean(
    item &&
      typeof item === 'object' &&
      !(item.templateName || '').toLowerCase().includes('folder') &&
      item.fields &&
      typeof item.fields === 'object'
  );
}

function applyLimit(
  items: CarouselChildItem[],
  limit: number | undefined
): CarouselChildItem[] {
  return limit !== undefined ? items.slice(0, limit) : items;
}

function collectGuids(input: unknown, acc: Set<string>): void {
  if (!input) return;
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (trimmed.startsWith('/sitecore/')) acc.add(trimmed);
    const matches = trimmed.match(GUID_REGEX);
    if (matches) matches.forEach((m) => acc.add(m));
    return;
  }
  if (Array.isArray(input)) {
    input.forEach((entry) => collectGuids(entry, acc));
    return;
  }
  if (typeof input === 'object') {
    const obj = input as Record<string, unknown>;
    if (typeof obj.id === 'string') collectGuids(obj.id, acc);
    if (typeof obj.path === 'string') collectGuids(obj.path, acc);
    if (obj.value !== undefined) collectGuids(obj.value, acc);
    for (const [k, v] of Object.entries(obj)) {
      if (k !== 'id' && k !== 'path' && k !== 'value') {
        collectGuids(v, acc);
      }
    }
  }
}

function collectPlaceholderDataSources(placeholders: unknown, acc: Set<string>): void {
  if (!placeholders || typeof placeholders !== 'object') return;
  if (Array.isArray(placeholders)) {
    for (const entry of placeholders) {
      if (!entry || typeof entry !== 'object') continue;
      const comp = entry as {
        componentName?: string;
        dataSource?: string;
        params?: unknown;
        fields?: unknown;
        placeholders?: unknown;
      };
      const normalizedComp = normalizeKey(comp.componentName || '');
      const isChrome = CHROME_COMPONENT_NAMES.has(normalizedComp);

      if (!isChrome) {
        if (
          comp.dataSource &&
          typeof comp.dataSource === 'string' &&
          comp.dataSource.trim() &&
          !comp.dataSource.toLowerCase().startsWith('local:')
        ) {
          acc.add(comp.dataSource.trim());
        }
        if (comp.params) {
          collectGuids(comp.params, acc);
        }
        if (comp.fields) {
          collectGuids(comp.fields, acc);
        }
      }
      if (comp.placeholders) collectPlaceholderDataSources(comp.placeholders, acc);
    }
    return;
  }
  Object.values(placeholders as Record<string, unknown>).forEach((val) =>
    collectPlaceholderDataSources(val, acc)
  );
}

function extractRouteContext(route: unknown): {
  entityId?: string;
  candidateIds: string[];
} {
  if (!route || typeof route !== 'object') {
    return { entityId: undefined, candidateIds: [] };
  }

  const typedRoute = route as {
    itemId?: string;
    placeholders?: unknown;
    fields?: Record<string, unknown>;
  };

  let explicitDs: string | undefined;
  const ds = typedRoute.fields?.DataSource;
  if (typeof ds === 'string' && ds.trim()) {
    explicitDs = ds.trim();
  } else if (ds && typeof ds === 'object') {
    const dsObj = ds as { id?: string; value?: string | { id?: string } };
    if (typeof dsObj.id === 'string' && dsObj.id.trim()) explicitDs = dsObj.id.trim();
    else if (typeof dsObj.value === 'string' && dsObj.value.trim()) explicitDs = dsObj.value.trim();
    else if (dsObj.value && typeof dsObj.value === 'object' && typeof dsObj.value.id === 'string') {
      explicitDs = dsObj.value.id.trim();
    }
  }

  const candidates = new Set<string>();
  if (explicitDs) candidates.add(explicitDs);
  if (typedRoute.fields) {
    Object.values(typedRoute.fields).forEach((val) => collectGuids(val, candidates));
  }
  collectPlaceholderDataSources(typedRoute.placeholders, candidates);

  return {
    entityId: explicitDs || typedRoute.itemId,
    candidateIds: Array.from(candidates),
  };
}

interface CarouselBaseProps extends CarouselBarProps {
  orientation: 'horizontal' | 'vertical';
  defaultCardVariant: CardVariantName;
  mode: CarouselResolutionMode;
}

const CarouselBase = ({
  fields,
  params,
  rendering,
  page: pageProp,
  orientation,
  defaultCardVariant,
  mode,
}: CarouselBaseProps) => {
  const { page: contextPage } = useSitecore();
  const activePage = (contextPage || pageProp) as
    | {
        locale?: string;
        mode?: { isEditing?: boolean };
        layout?: { sitecore?: { route?: { itemLanguage?: string } } };
      }
    | undefined;

  const isEditing = Boolean(activePage?.mode?.isEditing);
  const route = activePage?.layout?.sitecore?.route;
  const activeLocale = activePage?.locale || route?.itemLanguage || 'en';
  const isRtl = activeLocale.toLowerCase().startsWith('ar');

  const componentFields = (fields ?? rendering?.fields) as
    | CarouselBarFields
    | undefined;

  const { entityId, candidateIds } = useMemo(
    () => extractRouteContext(route),
    [route]
  );
  const candidateIdsKey = candidateIds.join(',');

  const mergedParams = useMemo(
    () => ({ ...rendering?.params, ...params }),
    [rendering?.params, params]
  );

  const rawCardVariant = resolveParam(mergedParams, 'CardVariant');
  const extractedVariant = extractParamString(rawCardVariant);
  const cardVariantGuid =
    extractedVariant && SINGLE_GUID_REGEX.test(extractedVariant)
      ? extractedVariant
      : undefined;

  const childTemplateParam = extractParamString(
    resolveParam(mergedParams, 'ChildTemplate')
  );
  const limitParam = extractParamString(resolveParam(mergedParams, 'Limit'));
  const resolvedLimit = useMemo<number | undefined>(() => {
    const parsed = limitParam ? Number.parseInt(limitParam, 10) : Number.NaN;
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
    return mode === 'included' || mode === 'related'
      ? ENTITY_CARD_LIMIT
      : undefined;
  }, [limitParam, mode]);

  const [dynamicState, setDynamicState] = useState<{
    key: string;
    items: CarouselChildItem[];
    resolvedCardVariant?: string;
  }>({
    key: '',
    items: [],
    resolvedCardVariant: undefined,
  });

  const shouldFetch =
    (mode !== 'datasource' && Boolean(entityId)) || Boolean(cardVariantGuid);

  const requestKey = !shouldFetch
    ? ''
    : `${mode}::${entityId || ''}::${candidateIdsKey}::${activeLocale}::${
        childTemplateParam || ''
      }::${cardVariantGuid || ''}::${resolvedLimit ?? ''}`;

  useEffect(() => {
    if (!shouldFetch) return;

    let cancelled = false;
    const controller = new AbortController();

    (async () => {
      if (!isEditing) {
        const cached = readClientCache(requestKey);
        if (cached) {
          await Promise.resolve();
          if (!cancelled) {
            setDynamicState({
              key: requestKey,
              items: applyLimit(
                cached.items.filter(isCardableItem),
                resolvedLimit
              ),
              resolvedCardVariant: cached.resolvedCardVariant,
            });
          }
          return;
        }
      }

      const payload =
        mode === 'datasource'
          ? {
              mode: 'resolveVariant',
              locale: activeLocale,
              cardVariant: cardVariantGuid,
            }
          : {
              entityId,
              candidateIds: candidateIdsKey ? candidateIdsKey.split(',') : [],
              locale: activeLocale,
              mode,
              childTemplate: childTemplateParam,
              cardVariant: cardVariantGuid,
              limit: resolvedLimit,
            };

      try {
        const res = await fetch('/api/entity-carousel', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify(payload),
        });
        if (!res.ok) return;

        const data = (await res.json()) as EntityCarouselApiResponse;
        const validItems = Array.isArray(data.items)
          ? data.items.filter(isCardableItem)
          : [];

        if (!isEditing && (validItems.length > 0 || data.resolvedCardVariant)) {
          writeClientCache(requestKey, { ...data, items: validItems });
        }

        if (!cancelled) {
          setDynamicState({
            key: requestKey,
            items: applyLimit(validItems, resolvedLimit),
            resolvedCardVariant: data.resolvedCardVariant,
          });
        }
      } catch {
        // Ignore aborted or failed fetch
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [
    shouldFetch,
    mode,
    entityId,
    candidateIdsKey,
    activeLocale,
    childTemplateParam,
    cardVariantGuid,
    resolvedLimit,
    requestKey,
    isEditing,
  ]);

  const isCurrentRequest = dynamicState.key === requestKey;

  const items: CarouselChildItem[] = useMemo(() => {
    if (mode === 'datasource') {
      const raw = Array.isArray(componentFields?.CarouselData)
        ? componentFields.CarouselData
        : Array.isArray(componentFields?.Items)
          ? componentFields.Items
          : [];
      return applyLimit(raw.filter(isCardableItem), resolvedLimit);
    }
    return isCurrentRequest ? dynamicState.items : [];
  }, [mode, componentFields, resolvedLimit, isCurrentRequest, dynamicState.items]);

  const activeCardVariant: CardVariantName =
    (isCurrentRequest
      ? resolveCardVariantName(dynamicState.resolvedCardVariant)
      : undefined) ||
    resolveCardVariantName(rawCardVariant) ||
    resolveCardVariantName(defaultCardVariant) ||
    'Default';

  const SelectedCard: CardVariantComponent =
    CARD_REGISTRY.byExactName[activeCardVariant] ||
    CARD_REGISTRY.byNormalizedKey[normalizeKey(activeCardVariant)] ||
    CARD_REGISTRY.fallback;

  const isHorizontal = orientation === 'horizontal';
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
    if (!isHorizontal || items.length <= 1) return;
    let rafId = requestAnimationFrame(updateScrollState);
    const onResize = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateScrollState);
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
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

  const cardParams = useMemo<ComponentParams>(() => {
    const clean: ComponentParams = {};
    for (const [k, v] of Object.entries(mergedParams)) {
      if (typeof v === 'string') clean[k] = v;
    }
    clean.FieldNames = activeCardVariant;
    clean.CardVariant = activeCardVariant;
    return clean;
  }, [mergedParams, activeCardVariant]);

  const cardRendering = useMemo<ComponentRendering & { params: ComponentParams }>(
    () => ({
      ...rendering,
      componentName: rendering?.componentName || 'Card',
      uid: undefined,
      params: cardParams,
    }),
    [rendering, cardParams]
  );

  const renderingId = extractParamString(
    resolveParam(mergedParams, 'RenderingIdentifier')
  );
  const extraStyles = extractParamString(resolveParam(mergedParams, 'Styles'));
  const gridParams = extractParamString(
    resolveParam(mergedParams, 'GridParameters')
  );
  const sectionClassName = [styles.section, extraStyles, gridParams]
    .filter(Boolean)
    .join(' ');

  const eyebrowField = componentFields?.Eyebrow;
  const headerField = componentFields?.Header;
  const showEyebrow = Boolean(
    eyebrowField && (hasFieldContent(eyebrowField) || isEditing)
  );
  const showHeader = Boolean(
    headerField && (hasFieldContent(headerField) || isEditing)
  );

  const headingBlock =
    showEyebrow || showHeader ? (
      <div className={styles.headingGroup}>
        {showEyebrow && eyebrowField && (
          <p className={styles.eyebrow}>
            <Text field={eyebrowField} />
          </p>
        )}
        {showHeader && headerField && (
          <h2 className={styles.header}>
            <Text field={headerField} />
          </h2>
        )}
      </div>
    ) : null;

  if (items.length === 0) {
    return isEditing ? (
      <section
        id={renderingId || undefined}
        dir={isRtl ? 'rtl' : 'ltr'}
        className={sectionClassName}
      >
        <div className={styles.container}>
          {headingBlock && <div className={styles.headerRow}>{headingBlock}</div>}
          <div className={styles.editingSlot} />
        </div>
      </section>
    ) : null;
  }

  const showControls = isHorizontal && items.length > 1;

  return (
    <section
      id={renderingId || undefined}
      dir={isRtl ? 'rtl' : 'ltr'}
      className={sectionClassName}
    >
      <div className={styles.container}>
        {(headingBlock || showControls) && (
          <div className={styles.headerRow}>
            {headingBlock}
            {showControls && (
              <div
                className={styles.controls}
                role="group"
                aria-label={headerField?.value || 'Carousel controls'}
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
          className={isHorizontal ? styles.track : styles.singleColumnList}
        >
          {items.map((item, idx) => (
            <div key={item.id || idx} className={styles.slide}>
              <SelectedCard
                rendering={cardRendering}
                params={cardParams}
                fields={item.fields ?? {}}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export const Default = (props: CarouselBarProps) => (
  <CarouselBase
    {...props}
    orientation="horizontal"
    defaultCardVariant="Default"
    mode="datasource"
  />
);

export const SideSingleColumn = (props: CarouselBarProps) => (
  <CarouselBase
    {...props}
    orientation="vertical"
    defaultCardVariant="Default"
    mode="datasource"
  />
);

export const EntityIncludedItems = (props: CarouselBarProps) => (
  <CarouselBase
    {...props}
    orientation="vertical"
    defaultCardVariant="Default"
    mode="included"
  />
);

export const EntityRelatedItems = (props: CarouselBarProps) => (
  <CarouselBase
    {...props}
    orientation="vertical"
    defaultCardVariant="Default"
    mode="related"
  />
);

export default Default;