import { Field, LinkField } from '@sitecore-content-sdk/nextjs';
import { ComponentProps } from 'lib/component-props';

/**
 * Link child item (either `NavLink` inside a `FooterColumn` or `LegalLink`
 * in the bottom bar) returned by Datasource Item Children Resolver.
 */
export interface FooterLinkItemFields {
  Link?: LinkField;
  Label?: Field<string>;
  Title?: Field<string>;
  Text?: Field<string>;
}

export interface FooterLinkItem {
  id: string;
  url?: string;
  name?: string;
  displayName?: string;
  templateName?: string;
  templateId?: string;
  fields?: FooterLinkItemFields;
}

/**
 * `FooterColumn` item fields under `/sitecore/templates/Project/CHU/Templates/Footer/FooterColumn`.
 */
export interface FooterColumnItemFields {
  Heading?: Field<string>;
  Link?: LinkField;
  items?: FooterLinkItem[];
}

export interface FooterChildItem {
  id: string;
  url?: string;
  name?: string;
  displayName?: string;
  templateName?: string;
  templateId?: string;
  fields?: FooterColumnItemFields;
  items?: FooterLinkItem[];
  children?: FooterLinkItem[] | { results?: FooterLinkItem[] };
}

/**
 * Fields returned for `/sitecore/templates/Project/CHU/Templates/Footer/Footer`
 * with `Datasource Item Children Resolver`.
 */
export interface FooterFields {
  BrandName?: Field<string>;
  BrandDescription?: Field<string>;
  CopyrightText?: Field<string>;
  items?: FooterChildItem[];
}

export interface FooterParams {
  RenderingIdentifier?: string;
  styles?: string;
  [key: string]: string | undefined;
}

export interface FooterProps extends ComponentProps {
  params: ComponentProps['params'] & FooterParams;
  fields?: FooterFields;
}
