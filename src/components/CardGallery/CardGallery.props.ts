import type {
  ComponentParams,
  ComponentRendering,
  Field,
  LinkField,
} from '@sitecore-content-sdk/nextjs';
import type { CardableEntityFields, ReferencedItem } from '../Card/Card.props';

export interface ExtendedReferencedItem extends Omit<ReferencedItem, 'fields'> {
  templateName?: string;
  fields?: {
    Label?: Field<string>;
    Key?: Field<string>;
    Title?: Field<string>;
    Name?: Field<string>;
  };
}

export interface EntityItem {
  id?: string;
  name?: string;
  displayName?: string;
  templateName?: string;
  url?: string;
  fields?: CardableEntityFields & Record<string, unknown>;
}

export interface CardGalleryFields {
  /** Curated Treelist on CardGallery template */
  Items?: EntityItem[];
  /** Children array from Datasource Item Children Resolver */
  items?: EntityItem[];
  /** Optional shared link override */
  CardLink?: LinkField;
}

export interface CardGalleryProps {
  rendering: ComponentRendering & { params: ComponentParams };
  params: ComponentParams;
  fields: CardGalleryFields;
}

export type MessagesMap = Record<string, unknown>;

export function lookupMessage(messages: MessagesMap, key: string): string {
  if (!messages || !key) return '';

  const scopes: MessagesMap[] = [messages];
  for (const val of Object.values(messages)) {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      scopes.unshift(val as MessagesMap);
    }
  }

  for (const scope of scopes) {
    if (typeof scope[key] === 'string') return scope[key] as string;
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
    if (typeof current === 'string') return current;
  }

  return '';
}

/**
 * Resolves the display label for a Droplink target:
 * - LookupFolder / LookupItem -> reads `Label` (then `Key`)
 * - Site Folder items (Faculty, Club, Program, etc.) -> reads `Title` (then `Name`)
 */
export function getRefLabel(ref?: ExtendedReferencedItem | ReferencedItem | null): string {
  if (!ref) return '';
  const extended = ref as ExtendedReferencedItem;
  const tpl = (extended.templateName || '').toLowerCase();

  if (tpl === 'lookupitem' || extended.fields?.Label !== undefined) {
    return (
      extended.fields?.Label?.value ||
      extended.fields?.Key?.value ||
      extended.displayName ||
      extended.name ||
      ''
    );
  }

  return (
    extended.fields?.Title?.value ||
    extended.fields?.Name?.value ||
    extended.displayName ||
    extended.name ||
    ''
  );
}

/**
 * Returns true if a Sitecore JSON field value is a Droplink (or array of referenced items),
 * distinguishing it from scalar fields ({ value: ... }), Image fields ({ value: { src } }),
 * and Link fields ({ value: { href } }).
 */
export function isDroplinkFieldValue(fieldValue: unknown): boolean {
  if (!fieldValue) return false;

  if (Array.isArray(fieldValue)) {
    return (
      fieldValue.length > 0 &&
      fieldValue.every((entry) => isDroplinkFieldValue(entry))
    );
  }

  if (typeof fieldValue === 'object') {
    const obj = fieldValue as Record<string, unknown>;
    if ('value' in obj) return false;
    return Boolean(
      typeof obj.id === 'string' ||
        typeof obj.name === 'string' ||
        typeof obj.displayName === 'string' ||
        (obj.fields && typeof obj.fields === 'object')
    );
  }

  return false;
}

/** Extracts 0..N labels from a Droplink object or Multilist/Treelist array */
export function extractDroplinkLabels(fieldValue: unknown): string[] {
  if (!isDroplinkFieldValue(fieldValue)) return [];

  if (Array.isArray(fieldValue)) {
    return fieldValue
      .map((entry) => getRefLabel(entry as ExtendedReferencedItem))
      .filter(Boolean);
  }

  const refLabel = getRefLabel(fieldValue as ExtendedReferencedItem);
  return refLabel ? [refLabel] : [];
}

/** Converts PascalCase field names (e.g. "EventType") to readable fallback labels ("Event Type") */
export function humanizeFieldKey(fieldKey: string): string {
  return fieldKey
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim();
}

export function normalizeToken(val: string): string {
  return val.trim().toLowerCase();
}

export function buildCardFields(
  item: EntityItem,
  galleryCardLink?: LinkField
): CardableEntityFields {
  const resolvedLink = item.fields?.CardLink?.value?.href
    ? item.fields.CardLink
    : galleryCardLink?.value?.href
      ? galleryCardLink
      : item.url
        ? { value: { href: item.url } }
        : undefined;

  return {
    ...item.fields,
    CardLink: resolvedLink,
  };
}