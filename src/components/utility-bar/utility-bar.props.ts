import { Field, LinkField } from '@sitecore-content-sdk/nextjs';
import { ComponentProps } from 'lib/component-props';

/**
 * Child item fields for template
 * `/sitecore/templates/Project/CHU/Templates/Navigation/NavLink`
 * returned via Datasource Item Children Resolver.
 */
export interface NavLinkItemFields {
  Label?: Field<string>;
  Link?: LinkField;
  /** Optional fallback aliases if content templates vary across branches */
  Title?: Field<string>;
  Text?: Field<string>;
}

export interface UtilityBarNavItem {
  id: string;
  url?: string;
  name?: string;
  displayName?: string;
  fields?: NavLinkItemFields;
}

/**
 * Fields returned for `/sitecore/templates/Project/CHU/Templates/Navigation/UtilityBar`
 * with `Datasource Item Children Resolver`.
 */
export interface UtilityBarFields {
  HotlineLabel?: Field<string>;
  ShowLanguageSwitcher?: Field<boolean | string | number>;
  items?: UtilityBarNavItem[];
}

export interface UtilityBarParams {
  RenderingIdentifier?: string;
  styles?: string;
  [key: string]: string | undefined;
}

export interface UtilityBarProps extends ComponentProps {
  params: ComponentProps['params'] & UtilityBarParams;
  fields?: UtilityBarFields;
}
