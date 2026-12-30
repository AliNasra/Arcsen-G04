import { ImageField, LinkField } from '@sitecore-content-sdk/nextjs';
import { ComponentProps } from 'lib/component-props';
import { UtilityBarNavItem } from 'components/utility-bar/utility-bar.props';

/**
 * Child `NavLink` item returned by Datasource Item Children Resolver
 * from `/sitecore/templates/Project/CHU/Templates/Navigation/NavLink`.
 */
export type NavigationBarItem = UtilityBarNavItem;

/**
 * Fields returned for `/sitecore/templates/Project/CHU/Templates/Navigation/NavigationBar`
 * with `Datasource Item Children Resolver`.
 */
export interface NavigationBarFields {
  Logo?: ImageField;
  LogoLink?: LinkField;
  SearchPageLink?: LinkField;
  PrimaryCta?: LinkField;
  items?: NavigationBarItem[];
}

export interface NavigationBarParams {
  RenderingIdentifier?: string;
  styles?: string;
  [key: string]: string | undefined;
}

export interface NavigationBarProps extends ComponentProps {
  params: ComponentProps['params'] & NavigationBarParams;
  fields?: NavigationBarFields;
}
