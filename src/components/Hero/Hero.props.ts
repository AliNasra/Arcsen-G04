import { Field, ImageField } from '@sitecore-content-sdk/nextjs';
import { ComponentProps } from 'lib/component-props';

export interface HeroMetaItem {
  label: string;
  value?: Field<string>;
}

export interface HeroStatItem {
  value?: Field<string>;
  label?: Field<string>;
}

export interface HeroFilterChip {
  label: string;
  value: string;
}

export interface HeroFields {
  Eyebrow?: Field<string>;
  Title?: Field<string>;
  HeroSubtitle?: Field<string>;
  HeroImage?: ImageField;
  /** Optional metadata items for SplitDetail (2x2 grid) */
  MetaItems?: HeroMetaItem[];
  /** Optional stat items for AdmissionHero (4-column strip) */
  Stats?: HeroStatItem[];
  /** Optional category filter chips for PageHeaderWithSearch */
  FilterChips?: HeroFilterChip[];
  SearchPlaceholder?: Field<string>;

  StudentNumber?: Field<string | number>;
  IndustryPartners?: Field<string | number>;
  TeachingStaff?: Field<string | number>;
}

export interface HeroParams {
  ShowBreadcrumbs?: string;
  styles?: string;
}

export type HeroProps = ComponentProps & {
  fields?: HeroFields;
  params?: HeroParams;
};

export interface RouteAncestor {
  name: string;
  displayName?: string;
  url?: { path?: string };
}

export interface BreadcrumbItem {
  label: string;
  href: string;
}