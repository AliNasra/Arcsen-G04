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
  /** Children array populated by Sitecore's Datasource Item Children Resolver */
  items?: EntityItem[];
  /** Optional shared link fallback if defined on the datasource */
  CardLink?: LinkField;
  [key: string]: unknown;
}

export interface CardGalleryProps {
  rendering: ComponentRendering & {
    params: ComponentParams;
    fields?: CardGalleryFields;
  };
  params: ComponentParams;
  fields?: CardGalleryFields;
}

export type MessagesMap = Record<string, unknown>;

export function safeText(val: unknown): string {
  if (typeof val === 'string') return val;
  if (typeof val === 'number') return String(val);
  return '';
}

export function normalizeId(id?: string): string {
  return (id || '').replace(/[{}]/g, '').trim().toLowerCase();
}

export function normalizeToken(val: string): string {
  return val.trim().toLowerCase();
}

export function humanizeFieldKey(fieldKey: string): string {
  return fieldKey
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim();
}

export function getItemTitle(item: EntityItem): string {
  return (
    safeText(item.fields?.Title?.value) ||
    safeText(item.displayName) ||
    safeText(item.name)
  );
}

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

export function isDroplinkFieldValue(fieldValue: unknown): boolean {
  if (!fieldValue) return false;

  if (Array.isArray(fieldValue)) {
    return fieldValue.length > 0 && fieldValue.every(isDroplinkFieldValue);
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

export function extractDroplinkLabels(fieldValue: unknown): string[] {
  if (!isDroplinkFieldValue(fieldValue)) return [];

  if (Array.isArray(fieldValue)) {
    return fieldValue
      .map((entry) => getRefLabel(entry as ExtendedReferencedItem))
      .filter(Boolean);
  }

  const label = getRefLabel(fieldValue as ExtendedReferencedItem);
  return label ? [label] : [];
}

/**
 * Ensures only child items inheriting from `_CardableEntity` are rendered
 * (excludes nested subfolders or non-cardable items).
 */
export function isCardableEntityItem(item: EntityItem): boolean {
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

export function resolveCardableChildren(
  fields?: CardGalleryFields,
  rendering?: ComponentRendering & { fields?: CardGalleryFields }
): EntityItem[] {
  const candidates =
    (Array.isArray(fields?.items) ? fields.items : undefined) ??
    (Array.isArray(rendering?.fields?.items) ? rendering.fields.items : undefined) ??
    [];

  return candidates.filter(isCardableEntityItem);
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