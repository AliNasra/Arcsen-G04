import React, { JSX } from 'react';
import { Field, ImageField, LinkField } from '@sitecore-content-sdk/nextjs';
import { queryEdgeGraphQL } from 'lib/edge-graphql';
import NavigationBarClient from './NavigationBarClient.dev';
import { NavigationBarFields, NavigationBarProps } from './navigation-bar.props';

const NAVIGATION_BAR_GRAPHQL_QUERY = `
  query NavigationBarData($itemId: String!, $language: String!) {
    navBar: item(path: $itemId, language: $language) {
      logo: field(name: "Logo") { jsonValue }
      logoLink: field(name: "LogoLink") { jsonValue }
      searchPageLink: field(name: "SearchPageLink") { jsonValue }
      primaryCta: field(name: "PrimaryCta") { jsonValue }
      children {
        results {
          id
          name
          displayName
          label: field(name: "Label") { jsonValue }
          link: field(name: "Link") { jsonValue }
        }
      }
    }
  }
`;

interface NavigationBarGraphQLResponse {
  navBar?: {
    logo?: { jsonValue?: ImageField };
    logoLink?: { jsonValue?: LinkField };
    searchPageLink?: { jsonValue?: LinkField };
    primaryCta?: { jsonValue?: LinkField };
    children?: {
      results?: Array<{
        id: string;
        name?: string;
        displayName?: string;
        label?: { jsonValue?: Field<string> };
        link?: { jsonValue?: LinkField };
      }>;
    };
  };
}

async function resolveNavigationBarFields(
  fields: NavigationBarFields | undefined,
  dataSource: string | undefined,
  language: string
): Promise<NavigationBarFields> {
  if (!dataSource) {
    return fields ?? {};
  }

  const data = await queryEdgeGraphQL<NavigationBarGraphQLResponse>(
    NAVIGATION_BAR_GRAPHQL_QUERY,
    { itemId: dataSource, language }
  );

  const nav = data?.navBar;
  if (!nav) {
    return fields ?? {};
  }

  return {
    Logo: nav.logo?.jsonValue ?? fields?.Logo,
    LogoLink: nav.logoLink?.jsonValue ?? fields?.LogoLink,
    SearchPageLink: nav.searchPageLink?.jsonValue ?? fields?.SearchPageLink,
    PrimaryCta: nav.primaryCta?.jsonValue ?? fields?.PrimaryCta,
    items:
      nav.children?.results?.map((child) => ({
        id: child.id,
        name: child.name,
        displayName: child.displayName,
        fields: {
          Label: child.label?.jsonValue,
          Link: child.link?.jsonValue,
        },
      })) ?? fields?.items,
  };
}

export const Default = async ({
  params,
  fields,
  rendering,
  page,
}: NavigationBarProps): Promise<JSX.Element> => {
  const isEditing = Boolean(page?.mode?.isEditing);
  const currentLocale =
    page?.locale || page?.layout?.sitecore?.context?.language || 'en';
  const isRtl = currentLocale.toLowerCase().startsWith('ar');
  const resolvedFields = isEditing
    ? (fields ?? {})
    : await resolveNavigationBarFields(fields, rendering?.dataSource, currentLocale);

  return (
    <NavigationBarClient
      fields={resolvedFields}
      renderingId={params?.RenderingIdentifier}
      styles={params?.styles}
      isEditing={isEditing}
      isRtl={isRtl}
    />
  );
};

export default Default;
