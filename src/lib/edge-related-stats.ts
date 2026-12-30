type ChildResult = {
  id?: string;
  name?: string;
  ref?: { value?: string };
  sumField?: { value?: string };
};

type ChildrenResponse = {
  data?: {
    item?: {
      id?: string;
      name?: string;
      children?: {
        total?: number;
        pageInfo?: {
          endCursor?: string;
          hasNext?: boolean;
        };
        results?: ChildResult[];
      };
    } | null;
  };
  errors?: unknown[];
};

export type RelatedStatsOptions = {
  folderPath: string;
  language: string;
  refFieldName: string;
  targetId: string;
  sumFieldName?: string;
};

export type RelatedStatsResult = {
  total: number;
  sum: number;
  folderTotal: number;
  fetchedCount: number;
};

function normalizeId(id: string): string {
  return id.replace(/[{}-]/g, '').toLowerCase();
}

const buildQuery = (includeAfter: boolean, includeSum: boolean) => `
  query GetChildren(
    $path: String!
    $language: String!
    $refField: String!
    ${includeSum ? '$sumField: String!' : ''}
    ${includeAfter ? '$after: String!' : ''}
  ) {
    item(path: $path, language: $language) {
      children(first: 10${includeAfter ? ', after: $after' : ''}) {
        total
        pageInfo {
          endCursor
          hasNext
        }
        results {
          id
          name
          ref: field(name: $refField) {
            value
          }
          ${includeSum ? 'sumField: field(name: $sumField) { value }' : ''}
        }
      }
    }
  }
`;

export async function getRelatedStats({
  folderPath,
  language,
  refFieldName,
  targetId,
  sumFieldName,
}: RelatedStatsOptions): Promise<RelatedStatsResult> {
  const contextId =
    process.env.SITECORE_EDGE_CONTEXT_ID ||
    process.env.NEXT_PUBLIC_SITECORE_EDGE_CONTEXT_ID;

  if (!contextId) {
    throw new Error('Missing SITECORE_EDGE_CONTEXT_ID in .env.local');
  }

  const edgeUrl = `https://edge-platform.sitecorecloud.io/v1/content/api/graphql/v1?sitecoreContextId=${contextId}`;
  const targetNormalized = normalizeId(targetId);

  const allItems: ChildResult[] = [];
  let hasNext = true;
  let after: string | undefined;
  let folderTotal = 0;

  while (hasNext) {
    const isFirstPage = !after;
    const query = buildQuery(!isFirstPage, Boolean(sumFieldName));

    const variables: Record<string, string> = {
      path: folderPath,
      language,
      refField: refFieldName,
    };
    if (sumFieldName) variables.sumField = sumFieldName;
    if (after) variables.after = after;

    const response = await fetch(edgeUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables }),
      cache: 'no-store',
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Edge HTTP ${response.status}: ${body}`);
    }

    const json = (await response.json()) as ChildrenResponse;
    if (json.errors) {
      throw new Error(`GraphQL errors: ${JSON.stringify(json.errors)}`);
    }

    const children = json.data?.item?.children;
    if (!children) break;

    folderTotal = children.total ?? folderTotal;
    allItems.push(...(children.results ?? []));

    hasNext = Boolean(children.pageInfo?.hasNext && children.pageInfo?.endCursor);
    after = children.pageInfo?.endCursor;
  }

  const matched = allItems.filter((item) => {
    const raw = item.ref?.value;
    return raw ? normalizeId(raw).includes(targetNormalized) : false;
  });

  const sum = sumFieldName
    ? matched.reduce((acc, item) => {
        const parsed = Number(item.sumField?.value);
        return acc + (Number.isFinite(parsed) ? parsed : 0);
      }, 0)
    : 0;

  return {
    total: matched.length,
    sum,
    folderTotal,
    fetchedCount: allItems.length,
  };
}