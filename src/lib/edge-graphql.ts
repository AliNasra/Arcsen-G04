/**
 * Minimal server-side helper for querying Sitecore Experience Edge GraphQL
 * when a rendering uses `Datasource Item Children Resolver` (which omits
 * parent datasource fields and grandchildren beyond depth 1).
 */
export async function queryEdgeGraphQL<T>(
  query: string,
  variables: Record<string, unknown>
): Promise<T | null> {
  const contextId =
    process.env.SITECORE_EDGE_CONTEXT_ID ||
    process.env.NEXT_PUBLIC_SITECORE_EDGE_CONTEXT_ID;

  if (!contextId) {
    return null;
  }

  const edgeUrl = (
    process.env.NEXT_PUBLIC_SITECORE_EDGE_PLATFORM_HOSTNAME ||
    'https://edge-platform.sitecorecloud.io'
  ).replace(/\/$/, '');

  const endpoint = `${edgeUrl}/v1/content/api/graphql/v1?sitecoreContextId=${encodeURIComponent(
    contextId
  )}`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query, variables }),
      next: { revalidate: 60 },
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as { data?: T };
    return payload?.data ?? null;
  } catch {
    return null;
  }
}
