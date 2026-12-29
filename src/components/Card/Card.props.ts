import type {
  Field,
  ImageField,
  LinkField,
  ComponentParams,
  ComponentRendering,
} from '@sitecore-content-sdk/nextjs'; // Use '@sitecore-jss/sitecore-jss-nextjs' if your starter uses JSS

/** Referenced Droplink item shape returned by Sitecore GraphQL / Layout Service */
export interface ReferencedItem {
  id?: string;
  name?: string;
  displayName?: string;
  fields?: {
    Title?: Field<string>;
    Name?: Field<string>;
  };
}

/** Shared base fields from _CardableEntity + entity Title */
export interface CardableEntityFields {
  Title?: Field<string>;
  CardImage?: ImageField;
  CardSubtitle?: Field<string>;
  CardLink?: LinkField;

  // Standalone Card
  Tag?: Field<string> | ReferencedItem | null;

  // Program
  Faculty?: ReferencedItem | null;
  DegreeLevel?: ReferencedItem | null;
  DurationYears?: Field<number | string>;

  // Course
  CourseCode?: Field<string>;
  CreditHours?: Field<number | string>;

  // Event
  Classification?: ReferencedItem | null;
  EventDate?: Field<string>;
  IsFeatured?: Field<boolean | number>;

  // Office / Site
  WorkingSystem?: Field<string>;
  AddressText?: Field<string>;

  // Club
  ContactEmail?: Field<string>;
}

export interface CardProps {
  rendering: ComponentRendering & { params: ComponentParams };
  params: ComponentParams;
  fields: CardableEntityFields;
  /** Optional explicit override (e.g. when called from CardGallery / CarouselBar) */
  templateName?: string;
}

/** Translator helpers resolved from the dictionary in Card.tsx */
export interface CardLabels {
  years: (count: number | string) => string;
  creditHours: string;
}

/** Normalized data consumed by every variant */
export interface NormalizedCardData {
  title?: Field<string>;
  subtitle?: Field<string>;
  image?: ImageField;
  link?: LinkField;
  tag?: string;
  meta?: string;
  date?: string;
  ctaKey: string;
}

/** Safely extracts a display label from a Droplink reference or Text field */
function getLabel(field?: Field<string> | ReferencedItem | null): string {
  if (!field) return '';
  if ('value' in field && typeof field.value === 'string') return field.value;
  if ('fields' in field && field.fields?.Title?.value) return field.fields.Title.value;
  if ('displayName' in field && field.displayName) return field.displayName;
  if ('name' in field && field.name) return field.name;
  return '';
}

/** Formats Sitecore ISO date (e.g. 20270116T100000Z or 2027-01-16T10:00:00Z) */
function formatEventDate(raw?: string, locale = 'en'): string {
  if (!raw) return '';
  // Normalize Sitecore compact ISO format YYYYMMDDTHHMMSSZ -> YYYY-MM-DDTHH:MM:SSZ
  const normalized = /^\d{8}T\d{6}Z$/.test(raw)
    ? `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}T${raw.slice(9, 11)}:${raw.slice(11, 13)}:${raw.slice(13, 15)}Z`
    : raw;

  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return raw;

  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

/**
 * Maps a standalone Card or any _CardableEntity (Faculty, Program, Course,
 * Office, Site, Event, Club) into a unified object for rendering.
 */
export function mapItemToCard(
  fields: CardableEntityFields,
  templateName: string | undefined,
  locale: string,
  labels: CardLabels
): NormalizedCardData {
  const key = (templateName || '').toLowerCase();

  let tag = '';
  let meta = '';
  let date = '';
  let ctaKey = 'Common.ReadArticle';

  switch (key) {
    case 'program': {
      const faculty = getLabel(fields.Faculty);
      const duration = fields.DurationYears?.value
        ? labels.years(fields.DurationYears.value)
        : '';
      tag = [faculty, duration].filter(Boolean).join(' · ');
      meta = tag;
      ctaKey = 'Common.ViewProgram';
      break;
    }

    case 'faculty':
      tag = getLabel(fields.Tag);
      ctaKey = 'Common.Explore';
      break;

    case 'course': {
      tag = fields.CourseCode?.value || '';
      meta = fields.CreditHours?.value
        ? `${fields.CreditHours.value} ${labels.creditHours}`
        : '';
      ctaKey = 'Common.Explore';
      break;
    }

    case 'event':
      tag = getLabel(fields.Classification);
      date = formatEventDate(fields.EventDate?.value, locale);
      ctaKey = 'Common.ReadArticle';
      break;

    case 'office':
      meta = fields.WorkingSystem?.value || '';
      ctaKey = 'Common.ContactAdmissions';
      break;

    case 'site':
      tag = getLabel(fields.Tag);
      meta = fields.AddressText?.value || fields.WorkingSystem?.value || '';
      ctaKey = 'Common.Directions';
      break;

    case 'club':
      meta = fields.ContactEmail?.value || '';
      ctaKey = 'Common.Explore';
      break;

    default:
      tag =
        getLabel(fields.Tag) ||
        getLabel(fields.Classification) ||
        fields.CourseCode?.value ||
        '';
      date = formatEventDate(fields.EventDate?.value, locale);
      ctaKey = 'Common.ReadArticle';
      break;
  }

  return {
    title: fields.Title,
    subtitle: fields.CardSubtitle,
    image: fields.CardImage,
    link: fields.CardLink,
    tag,
    meta,
    date,
    ctaKey,
  };
}
