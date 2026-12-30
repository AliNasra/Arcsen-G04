import React, { JSX } from 'react';
import { Field, LinkField } from '@sitecore-content-sdk/nextjs';
import { queryEdgeGraphQL } from 'lib/edge-graphql';
import UtilityBarClient from './UtilityBarClient.dev';
import { UtilityBarFields, UtilityBarProps } from './utility-bar.props';

const UTILITY_BAR_GRAPHQL_QUERY = `
  query UtilityBarData($itemId: String!, $language: String!) {
    utilityBar: item(path: $itemId, language: $language) {
      hotlineLabel: field(name: "HotlineLabel") { jsonValue }
      showLanguageSwitcher: field(name: "ShowLanguageSwitcher") { jsonValue }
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

interface UtilityBarGraphQLResponse {
  utilityBar?: {
    hotlineLabel?: { jsonValue?: Field<string> };
    showLanguageSwitcher?: { jsonValue?: Field<boolean | string | number> };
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

async function resolveUtilityBarFields(
  fields: UtilityBarFields | undefined,
  dataSource: string | undefined,
  language: string
): Promise<UtilityBarFields> {
  if (!dataSource) {
    return fields ?? {};
  }

  const data = await queryEdgeGraphQL<UtilityBarGraphQLResponse>(
    UTILITY_BAR_GRAPHQL_QUERY,
    { itemId: dataSource, language }
  );

  const bar = data?.utilityBar;
  if (!bar) {
    return fields ?? {};
  }

  return {
    HotlineLabel: bar.hotlineLabel?.jsonValue ?? fields?.HotlineLabel,
    ShowLanguageSwitcher:
      bar.showLanguageSwitcher?.jsonValue ?? fields?.ShowLanguageSwitcher,
    items:
      bar.children?.results?.map((child) => ({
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
}: UtilityBarProps): Promise<JSX.Element> => {
  const isEditing = Boolean(page?.mode?.isEditing);
  const currentLocale =
    page?.locale || page?.layout?.sitecore?.context?.language || 'en';
  const resolvedFields = isEditing
    ? (fields ?? {})
    : await resolveUtilityBarFields(fields, rendering?.dataSource, currentLocale);

  return (
    <UtilityBarClient
      fields={resolvedFields}
      renderingId={params?.RenderingIdentifier}
      styles={params?.styles}
      isEditing={isEditing}
      currentLocale={currentLocale}
    />
  );
};

export default Default;
