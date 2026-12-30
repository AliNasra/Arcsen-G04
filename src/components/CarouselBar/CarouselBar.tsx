import type {
  ComponentRendering,
  LayoutServiceData,
} from '@sitecore-content-sdk/nextjs';
import scConfig from '../../../sitecore.config';
import type {
  CarouselBarProps,
  CarouselCardFields,
  CarouselChildItem,
  GraphQLFieldEntry,
} from './CarouselBar.props';

export { Default, FeaturedSpotlight } from './CarouselBar.client';

const FOLDER_CHILDREN_QUERY = /* GraphQL */ `
  query GetFolderChildren($folderId: String!, $language: String!) {
    item(path: $folderId, language: $language) {
      id
      name
      children(first: 25, hasLayout: false) {
        results {
          id
          name
          displayName
          template {
            name
          }
          fields {
            name
            jsonValue
          }
        }
      }
    }
  }
`;

function normalizeItemFields(
  rawFields?: CarouselCardFields | GraphQLFieldEntry[]
): CarouselCardFields {
  if (!rawFields) return {};
  if (!Array.isArray(rawFields)) return rawFields;

  const mapped: CarouselCardFields = {};
  for (const entry of rawFields) {
    if (entry?.name) {
      mapped[entry.name] = entry.jsonValue;
    }
  }
  return mapped;
}

function extractFolderId(carouselData: unknown): string | undefined {
  if (!carouselData) return undefined;
  if (typeof carouselData === 'string') return carouselData.trim() || undefined;
  if (typeof carouselData === 'object' && !Array.isArray(carouselData)) {
    const obj = carouselData as { id?: string; value?: string };
    return obj.id || obj.value || undefined;
  }
  return undefined;
}

function resolvePreloadedItems(fields?: CarouselBarProps['fields']): CarouselChildItem[] {
  if (!fields) return [];
  if (Array.isArray(fields.CarouselData)) return fields.CarouselData;
  if (Array.isArray(fields.items)) return fields.items;
  if (Array.isArray(fields.children)) return fields.children;
  return [];
}

function getGraphQLConfig(): { endpoint: string; headers: Record<string, string> } {
  const edgeUrl = scConfig?.api?.edge?.edgeUrl?.replace(/\/$/, '');
  const contextId = scConfig?.api?.edge?.contextId;

  if (edgeUrl && contextId) {
    const basePath = edgeUrl.includes('edge-platform.sitecorecloud.io')
      ? `${edgeUrl}/v1/content/api/graphql/v1`
      : `${edgeUrl}/api/graphql/v1`;

    return {
      endpoint: `${basePath}?sitecoreContextId=${encodeURIComponent(contextId)}`,
      headers: {
        'Content-Type': 'application/json',
      },
    };
  }

  const localEndpoint =
    scConfig?.api?.local?.apiHost && scConfig?.api?.local?.path
      ? `${scConfig.api.local.apiHost.replace(/\/$/, '')}${scConfig.api.local.path}`
      : process.env.GRAPH_QL_ENDPOINT ||
        process.env.NEXT_PUBLIC_GRAPHQL_ENDPOINT ||
        '';

  const apiKey =
    scConfig?.api?.local?.apiKey ||
    process.env.SITECORE_API_KEY ||
    process.env.NEXT_PUBLIC_SITECORE_API_KEY ||
    '';

  return {
    endpoint: localEndpoint,
    headers: {
      'Content-Type': 'application/json',
      ...(apiKey ? { sc_apikey: apiKey } : {}),
    },
  };
}

async function fetchFolderChildren(
  folderId: string,
  language: string
): Promise<CarouselChildItem[]> {
  const { endpoint, headers } = getGraphQLConfig();
  if (!endpoint) return [];

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        query: FOLDER_CHILDREN_QUERY,
        variables: { folderId, language },
      }),
      cache: 'no-store',
    });

    if (!res.ok) {
      console.error('[CarouselBar] GraphQL HTTP error:', res.status, await res.text());
      return [];
    }

    const json = (await res.json()) as {
      errors?: unknown;
      data?: {
        item?: {
          children?: { results?: CarouselChildItem[] };
        };
      };
    };

    if (json?.errors) {
      console.error('[CarouselBar] GraphQL errors:', JSON.stringify(json.errors));
      return [];
    }

    const results = json?.data?.item?.children?.results ?? [];

    return results.map((child: CarouselChildItem) => ({
      ...child,
      templateName: child.templateName || child.template?.name,
      fields: normalizeItemFields(child.fields),
    }));
  } catch (err) {
    console.error('[CarouselBar] Fetch failed:', err);
    return [];
  }
}

export const getComponentServerProps = async (
  rendering: ComponentRendering,
  layoutData: LayoutServiceData
) => {
  const fields = rendering.fields as CarouselBarProps['fields'];
  const preloaded = resolvePreloadedItems(fields);
  if (preloaded.length > 0) {
    return { resolvedItems: preloaded };
  }

  const folderId = extractFolderId(fields?.CarouselData);
  if (!folderId) {
    return { resolvedItems: [] };
  }

  const language = layoutData?.sitecore?.context?.language || 'en';
  const resolvedItems = await fetchFolderChildren(folderId, language);
  return { resolvedItems };
};