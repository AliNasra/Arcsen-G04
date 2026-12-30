import { Field, ImageField } from '@sitecore-content-sdk/nextjs';
import { ComponentProps } from 'lib/component-props';

export interface DroplinkItemFields {
  Title?: Field<string>;
  Label?: Field<string>;
  Name?: Field<string>;
}

export interface DroplinkField {
  id?: string;
  url?: string;
  name?: string;
  displayName?: string;
  fields?: DroplinkItemFields;
}

export interface HeroMetaItem {
  label: string;
  value?: Field<string | number>;
}

export interface HeroStatItem {
  value?: Field<string | number>;
  label?: Field<string>;
}

export interface HeroFilterChip {
  label: string;
  value: string;
}

export interface HeroFields {
  DataSource?: DroplinkField;
  Eyebrow?: Field<string>;
  Title?: Field<string>;
  HeroSubtitle?: Field<string>;
  HeroImage?: ImageField;
  /** Optional metadata items for SplitDetail (2x2 grid) */
  MetaItems?: HeroMetaItem[];
  /** Optional stat items */
  Stats?: HeroStatItem[];
  /** Optional category filter chips for PageHeaderWithSearch */
  FilterChips?: HeroFilterChip[];
  SearchPlaceholder?: Field<string>;

  // Faculty fields (/sitecore/templates/Project/chu/Data/Faculty)
  Tag?: DroplinkField;
  StudentNumber?: Field<string | number>;
  IndustryPartners?: Field<string | number>;
  TeachingStaff?: Field<string | number>;

  // Program fields (/sitecore/templates/Project/chu/Data/Program)
  Faculty?: DroplinkField;
  DegreeLevel?: DroplinkField;
  DurationYears?: Field<string | number>;
  StudyMode?: DroplinkField;
  InstructionLanguage?: DroplinkField;
  Intake?: DroplinkField | Field<string> | string;
  TuitionFees?: Field<string>;
  CreditHours?: Field<string | number>;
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