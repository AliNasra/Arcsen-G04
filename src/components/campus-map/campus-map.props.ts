import { Field, ImageField, LinkField } from '@sitecore-content-sdk/nextjs';
import { ComponentProps } from 'lib/component-props';

/**
 * Droplink target item under `/sitecore/content/CHU/chu/Data/Lookups/Site/Tag`
 * (template `/sitecore/templates/Project/CHU/Helper Templates/LookupItem`).
 */
export interface SiteTagLookupItem {
  id?: string;
  url?: string;
  name?: string;
  displayName?: string;
  fields?: {
    Key?: Field<string>;
    Label?: Field<string>;
  };
}

/**
 * Field schema for child items under `/Data/Site`
 * (template `/sitecore/templates/Project/CHU/Data Templates/Site/Site`
 * inheriting `_CardableEntity`), returned by Datasource Item Children Resolver.
 */
export interface SiteItemFields {
  // Site template own fields
  Title?: Field<string>;
  Tag?: SiteTagLookupItem;
  AddressText?: Field<string>;
  Latitude?: Field<string | number>;
  Longitude?: Field<string | number>;
  Phone?: Field<string>;
  WorkingSystem?: Field<string>;

  // Inherited from _CardableEntity
  CardImage?: ImageField;
  CardSubtitle?: Field<string>;
  CardLink?: LinkField;

  // Optional fallback aliases for resilience
  Name?: Field<string>;
  Address?: Field<string>;
  Hours?: Field<string>;
  Schedule?: Field<string>;
  DirectionsLink?: LinkField;
}

/**
 * A single child Site item resolved from `/Data/Site`.
 */
export interface SiteChildItem {
  id: string;
  url?: string;
  name?: string;
  displayName?: string;
  fields?: SiteItemFields;
}

/**
 * Rendering parameters defined in
 * `/sitecore/templates/Project/CHU/Rendering Parameters/CampusMap Parameters`.
 */
export interface CampusMapParams {
  DefaultZoom?: string;
  RenderingIdentifier?: string;
  styles?: string;
  [key: string]: string | undefined;
}

/**
 * Fields returned by Datasource Item Children Resolver for CampusMap.
 */
export interface CampusMapFields {
  items?: SiteChildItem[];
  Eyebrow?: Field<string>;
  Heading?: Field<string>;
}

export interface CampusMapProps extends ComponentProps {
  params: ComponentProps['params'] & CampusMapParams;
  fields?: CampusMapFields;
}

/**
 * Normalized site coordinates passed to the client-only Leaflet map canvas.
 */
export interface MappedSite {
  id: string;
  name: string;
  address: string;
  tagLabel?: string;
  lat: number;
  lng: number;
}

export interface CampusMapCanvasProps {
  sites: MappedSite[];
  activeSiteId: string | null;
  defaultZoom: number;
  onSelectSite: (id: string) => void;
}
