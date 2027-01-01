import { NextRequest, NextResponse } from 'next/server';

type CarouselMode = 'included' | 'related' | 'resolveVariant';

interface RawGraphQLField {
  name: string;
  jsonValue: unknown;
}

interface RawGraphQLTreeNode {
  id: string;
  name: string;
  displayName?: string;
  path: string;
  hasChildren?: boolean;
  url?: { path?: string };
  template?: { id?: string; name?: string };
  fields?: RawGraphQLField[];
  children?: {
    results?: Array<{
      id: string;
      name: string;
      displayName?: string;
      path: string;
      template?: { id?: string; name?: string };
    }>;
  };
}

interface GetMetadataResponse {
  current?: RawGraphQLTreeNode;
  variant?: RawGraphQLTreeNode;
  childTpl?: RawGraphQLTreeNode;
}

interface GetChildrenPageResponse {
  item?: {
    children?: {
      pageInfo?: {
        hasNext?: boolean;
        endCursor?: string;
      };
      results?: RawGraphQLTreeNode[];
    };
  };
}

interface FolderInfo {
  id: string;
  name: string;
  path: string;
  templateId: string;
  templateName: string;
}

interface NormalizedEntity {
  id: string;
  rawId: string;
  name: string;
  displayName: string;
  path: string;
  urlPath?: string;
  templateId: string;
  templateName: string;
  folderId: string;
  folderName: string;
  folderTemplateId: string;
  folderTemplateName: string;
  fieldsMap: Record<string, unknown>;
  singleRefs: Map<string, string>;
  multiRefs: Map<string, Set<string>>;
  allRefIds: Set<string>;
  keywords: Set<string>;
}

interface CachedSiteIndex {
  expiresAt: number;
  allEntities: NormalizedEntity[];
  entityById: Map<string, NormalizedEntity>;
  dataItems: NormalizedEntity[];
  dataById: Map<string, NormalizedEntity>;
  templateFolders: FolderInfo[];
  dataToPageUrl: Map<string, string>;
  dataToHomeEntity: Map<string, NormalizedEntity>;
  homeToDataEntity: Map<string, NormalizedEntity>;
  referrersByTargetId: Map<string, Set<string>>;
  semanticVectorsById: Map<string, Map<string, number>>;
}

interface ResolvedTemplateFilter {
  templateIds: Set<string>;
  templateKeys: Set<string>;
}

const DEFAULT_LIMIT = 3;
const CACHE_TTL_MS = 60_000;
const ITEM_NAME_CACHE_TTL_MS = 300_000;
const MAX_PAGES_PER_FOLDER = 60;
const MAX_FOLDER_DEPTH = 6;

const siteIndexCache = new Map<string, CachedSiteIndex>();
const inFlightSiteIndex = new Map<string, Promise<CachedSiteIndex>>();
const resolvedNameCache = new Map<string, { expiresAt: number; value: string }>();
const resolvedTemplateFilterCache = new Map<
  string,
  { expiresAt: number; filter: ResolvedTemplateFilter }
>();
const GUID_REGEX = /[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}/gi;

const EXCLUDED_TEMPLATE_KEYWORDS = [
  'folder',
  'settings',
  'dictionary',
  'design',
  'site',
  'headless',
  'template',
  'media',
  'redirect',
  'carousel',
  'hero',
  'footer',
  'header',
  'navigation',
  'link list',
  'promo',
  'richtext',
];

const NON_CONTAINER_KEYWORDS = [
  'settings',
  'dictionary',
  'design',
  'media',
  'redirect',
  'carousel',
  'hero',
  'footer',
  'header',
  'navigation',
  'link list',
  'promo',
  'richtext',
];

const FUNCTION_WORDS = new Set([
  'about',
  'after',
  'also',
  'among',
  'and',
  'are',
  'based',
  'been',
  'between',
  'both',
  'build',
  'campus',
  'courses',
  'degree',
  'department',
  'departments',
  'develop',
  'developing',
  'discover',
  'education',
  'explore',
  'faculty',
  'field',
  'fields',
  'focus',
  'for',
  'from',
  'future',
  'global',
  'have',
  'into',
  'knowledge',
  'learn',
  'learning',
  'modern',
  'more',
  'our',
  'overview',
  'practical',
  'prepare',
  'prepares',
  'program',
  'programs',
  'research',
  'skills',
  'student',
  'students',
  'studies',
  'study',
  'that',
  'the',
  'their',
  'these',
  'this',
  'through',
  'undergraduate',
  'university',
  'with',
  'world',
]);

function stemWord(word: string): string {
  let w = word.toLowerCase();
  if (w.length <= 3) return w;
  if (w.endsWith('ies') && w.length > 4) w = `${w.slice(0, -3)}i`;
  else if (w.endsWith('ational')) w = `${w.slice(0, -7)}ate`;
  else if (w.endsWith('ization')) w = `${w.slice(0, -7)}ize`;
  else if (w.endsWith('fulness')) w = w.slice(0, -4);
  else if (w.endsWith('ousness')) w = w.slice(0, -4);
  else if (w.endsWith('iveness')) w = w.slice(0, -4);
  else if (w.endsWith('ement') && w.length > 6) w = w.slice(0, -5);
  else if (w.endsWith('ment') && w.length > 5) w = w.slice(0, -4);
  else if (w.endsWith('ness') && w.length > 5) w = w.slice(0, -4);
  else if (w.endsWith('able') && w.length > 5) w = w.slice(0, -4);
  else if (w.endsWith('ible') && w.length > 5) w = w.slice(0, -4);
  else if (w.endsWith('tion') && w.length > 5) w = `${w.slice(0, -4)}t`;
  else if (w.endsWith('sion') && w.length > 5) w = `${w.slice(0, -4)}s`;
  else if (w.endsWith('ally') && w.length > 5) w = w.slice(0, -4);
  else if (w.endsWith('ical') && w.length > 5) w = w.slice(0, -4);
  else if (w.endsWith('ing') && w.length > 5) w = w.slice(0, -3);
  else if (w.endsWith('ers') && w.length > 5) w = w.slice(0, -3);
  else if (w.endsWith('er') && w.length > 4) w = w.slice(0, -2);
  else if (w.endsWith('ed') && w.length > 4) w = w.slice(0, -2);
  else if (w.endsWith('ic') && w.length > 4) w = w.slice(0, -2);
  else if (w.endsWith('al') && w.length > 4) w = w.slice(0, -2);
  else if (w.endsWith('ly') && w.length > 4) w = w.slice(0, -2);
  else if (w.endsWith('s') && !w.endsWith('ss') && w.length > 3) w = w.slice(0, -1);
  if (w.endsWith('e') && w.length > 4) w = w.slice(0, -1);
  return w;
}

function singularize(word: string): string {
  const w = word.toLowerCase();
  if (w.endsWith('ies') && w.length > 4) return `${w.slice(0, -3)}y`;
  if (/(ses|ches|shes|xes)$/.test(w) && w.length > 4) return w.slice(0, -2);
  if (w.endsWith('s') && !w.endsWith('ss') && w.length > 3) return w.slice(0, -1);
  return w;
}

function normalizeGuid(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[{}-]/g, '').trim().toLowerCase();
}

function formatDashedGuid(normalized32: string): string {
  return normalized32.replace(
    /^(.{8})(.{4})(.{4})(.{4})(.{12})$/,
    '{$1-$2-$3-$4-$5}'
  );
}

function normalizeSlug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function normalizeTemplateKey(value: string): string {
  const cleaned = value
    .replace(/(folder|page|item|repository|list)$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
  return singularize(cleaned);
}

function extractKeywords(text: string): string[] {
  const words = text
    .toLowerCase()
    .replace(/<[^>]+>/g, ' ')
    .replace(/[^a-z\s]+/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length >= 4 && !FUNCTION_WORDS.has(word));

  const tokens = new Set<string>();
  for (const word of words) {
    tokens.add(word);
    tokens.add(stemWord(word));
  }
  return Array.from(tokens);
}

function cosineSimilarity(
  vecA: Map<string, number>,
  vecB: Map<string, number>
): number {
  if (vecA.size === 0 || vecB.size === 0) return 0;

  let dot = 0;
  let magA = 0;
  let magB = 0;

  for (const [term, valA] of vecA.entries()) {
    magA += valA * valA;
    const valB = vecB.get(term);
    if (valB !== undefined) {
      dot += valA * valB;
    }
  }

  for (const valB of vecB.values()) {
    magB += valB * valB;
  }

  if (magA === 0 || magB === 0) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

function getGraphQLConfig(): { url: string; headers: Record<string, string> } {
  const explicitEndpoint = (
    process.env.GRAPH_QL_ENDPOINT ||
    process.env.NEXT_PUBLIC_GRAPH_QL_ENDPOINT ||
    ''
  ).trim();

  const apiKey = (
    process.env.SITECORE_API_KEY ||
    process.env.NEXT_PUBLIC_SITECORE_API_KEY ||
    ''
  ).trim();

  if (explicitEndpoint) {
    return {
      url: explicitEndpoint,
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { sc_apikey: apiKey } : {}),
      },
    };
  }

  const contextId = (
    process.env.SITECORE_EDGE_CONTEXT_ID ||
    process.env.NEXT_PUBLIC_SITECORE_EDGE_CONTEXT_ID ||
    ''
  ).trim();

  const edgeBaseUrl = (
    process.env.SITECORE_EDGE_URL || 'https://edge-platform.sitecorecloud.io'
  )
    .trim()
    .replace(/\/$/, '');

  return {
    url: `${edgeBaseUrl}/v1/content/api/graphql/v1?sitecoreContextId=${encodeURIComponent(
      contextId
    )}`,
    headers: { 'Content-Type': 'application/json' },
  };
}

async function executeGraphQL<T>(
  query: string,
  variables: Record<string, unknown>
): Promise<T> {
  const { url, headers } = getGraphQLConfig();
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ query, variables }),
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`Sitecore GraphQL request failed (${res.status})`);
  }

  const payload = (await res.json()) as {
    data?: T;
    errors?: Array<{ message?: string }>;
  };

  if (payload.errors?.length) {
    throw new Error(payload.errors[0]?.message || 'Sitecore GraphQL error');
  }

  if (!payload.data) {
    throw new Error('Sitecore GraphQL returned empty data');
  }

  return payload.data;
}

const NODE_BASE_FIELDS = `
  id
  name
  displayName
  path
  hasChildren
  template {
    id
    name
  }
`;

const DATA_NODE_FIELDS = `
  ${NODE_BASE_FIELDS}
  fields {
    name
    jsonValue
  }
`;

const PAGE_NODE_FIELDS = `
  ${NODE_BASE_FIELDS}
  url {
    path
  }
  fields {
    name
    jsonValue
  }
`;

const GET_METADATA_QUERY = `
  query GetCarouselMetadata(
    $entityPath: String!
    $hasEntity: Boolean!
    $variantPath: String!
    $hasVariant: Boolean!
    $childTplPath: String!
    $hasChildTpl: Boolean!
    $language: String!
  ) {
    current: item(path: $entityPath, language: $language) @include(if: $hasEntity) {
      ${PAGE_NODE_FIELDS}
    }
    variant: item(path: $variantPath, language: $language) @include(if: $hasVariant) {
      ${DATA_NODE_FIELDS}
    }
    childTpl: item(path: $childTplPath, language: $language) @include(if: $hasChildTpl) {
      ${NODE_BASE_FIELDS}
      children(first: 25) {
        results {
          id
          name
          displayName
          path
          template {
            id
            name
          }
        }
      }
    }
  }
`;

const GET_SINGLE_ITEM_REFS_QUERY = `
  query GetSingleItemRefs($path: String!, $language: String!) {
    item(path: $path, language: $language) {
      ${DATA_NODE_FIELDS}
    }
  }
`;

const GET_FOLDER_HEADS_PAGE_QUERY = `
  query GetFolderHeadsPage($path: String!, $language: String!, $first: Int!, $after: String) {
    item(path: $path, language: $language) {
      children(first: $first, after: $after) {
        pageInfo {
          hasNext
          endCursor
        }
        results {
          ${NODE_BASE_FIELDS}
          url {
            path
          }
        }
      }
    }
  }
`;

const GET_DATA_ITEMS_PAGE_QUERY = `
  query GetDataItemsPage($path: String!, $language: String!, $first: Int!, $after: String) {
    item(path: $path, language: $language) {
      children(first: $first, after: $after) {
        pageInfo {
          hasNext
          endCursor
        }
        results {
          ${DATA_NODE_FIELDS}
        }
      }
    }
  }
`;

const GET_HOME_ITEMS_PAGE_QUERY = `
  query GetHomeItemsPage($path: String!, $language: String!, $first: Int!, $after: String) {
    item(path: $path, language: $language) {
      children(first: $first, after: $after) {
        pageInfo {
          hasNext
          endCursor
        }
        results {
          ${PAGE_NODE_FIELDS}
        }
      }
    }
  }
`;

async function fetchAllChildrenWithPageSize(
  path: string,
  language: string,
  query: string,
  pageSize: number
): Promise<RawGraphQLTreeNode[]> {
  const all: RawGraphQLTreeNode[] = [];
  const seenCursors = new Set<string>();
  let after: string | null = null;

  for (let page = 0; page < MAX_PAGES_PER_FOLDER; page++) {
    const res: GetChildrenPageResponse =
      await executeGraphQL<GetChildrenPageResponse>(query, {
        path,
        language,
        first: pageSize,
        after,
      });
    const connection: NonNullable<GetChildrenPageResponse['item']>['children'] =
      res.item?.children;
    const results: RawGraphQLTreeNode[] = connection?.results ?? [];
    all.push(...results);

    const hasNext = Boolean(connection?.pageInfo?.hasNext);
    const endCursor: string | undefined = connection?.pageInfo?.endCursor;
    if (!hasNext || !endCursor || seenCursors.has(endCursor)) {
      break;
    }
    seenCursors.add(endCursor);
    after = endCursor;
  }

  return all;
}

async function fetchAllChildren(
  path: string,
  language: string,
  query: string,
  initialPageSize = 3
): Promise<RawGraphQLTreeNode[]> {
  try {
    return await fetchAllChildrenWithPageSize(
      path,
      language,
      query,
      initialPageSize
    );
  } catch (err) {
    if (initialPageSize > 1) {
      return await fetchAllChildrenWithPageSize(path, language, query, 1);
    }
    throw err;
  }
}

function extractNameFromItem(
  item: RawGraphQLTreeNode | undefined,
  rawParam: string | undefined,
  locale: string,
  candidateFields: string[]
): string | undefined {
  if (!item) return undefined;

  let fromField = '';
  for (const fieldName of candidateFields) {
    const match = (item.fields || []).find(
      (f) => f.name.toLowerCase() === fieldName.toLowerCase()
    );
    const val = (match?.jsonValue as { value?: string } | undefined)?.value;
    if (typeof val === 'string' && val.trim()) {
      fromField = val.trim();
      break;
    }
  }

  const resolved = fromField || item.name?.trim() || item.displayName?.trim();
  const guid = normalizeGuid(rawParam);
  if (resolved && guid.length === 32) {
    resolvedNameCache.set(
      `${guid}::${locale.toLowerCase()}::${candidateFields.join(',')}`,
      { expiresAt: Date.now() + ITEM_NAME_CACHE_TTL_MS, value: resolved }
    );
  }
  return resolved;
}

function getCachedParamName(
  rawParam: string | undefined,
  locale: string,
  candidateFields: string[]
): { resolved?: string; needsFetchGuid?: string } {
  const trimmed = rawParam?.trim();
  if (!trimmed) return {};
  const guid = normalizeGuid(trimmed);
  if (guid.length !== 32) return { resolved: trimmed };

  const cacheKey = `${guid}::${locale.toLowerCase()}::${candidateFields.join(',')}`;
  const cached = resolvedNameCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { resolved: cached.value };
  }
  return { needsFetchGuid: formatDashedGuid(guid) };
}

function buildTemplateFilterFromNode(
  node: RawGraphQLTreeNode | undefined,
  rawChildTemplate: string,
  locale: string
): ResolvedTemplateFilter | undefined {
  if (!rawChildTemplate) return undefined;

  const templateIds = new Set<string>();
  const templateKeys = new Set<string>();

  const extractedGuids = extractGuids(rawChildTemplate);
  if (extractedGuids.length > 0) {
    extractedGuids.forEach((g) => templateIds.add(g));
  } else {
    for (const part of rawChildTemplate.split('|')) {
      const key = normalizeTemplateKey(part);
      if (key) templateKeys.add(key);
    }
  }

  if (node) {
    const nodeGuid = normalizeGuid(node.id);
    if (nodeGuid.length === 32) templateIds.add(nodeGuid);
    for (const label of [node.name, node.displayName]) {
      const k = normalizeTemplateKey(label || '');
      if (k) templateKeys.add(k);
    }

    // If ChildTemplate points to a custom Template Folder, include all child templates inside it
    const childTemplates = node.children?.results ?? [];
    for (const childTpl of childTemplates) {
      const cGuid = normalizeGuid(childTpl.id);
      if (cGuid.length === 32) templateIds.add(cGuid);
      for (const label of [childTpl.name, childTpl.displayName]) {
        const k = normalizeTemplateKey(label || '');
        if (k) templateKeys.add(k);
      }
    }
  }

  const filter = { templateIds, templateKeys };
  if (extractedGuids.length === 1 && node) {
    resolvedTemplateFilterCache.set(
      `${extractedGuids[0]}::${locale.toLowerCase()}`,
      { expiresAt: Date.now() + ITEM_NAME_CACHE_TTL_MS, filter }
    );
  }
  return filter;
}

function extractGuids(input: unknown): string[] {
  const found = new Set<string>();
  const visited = new Set<unknown>();

  function visit(val: unknown): void {
    if (!val) return;
    if (typeof val === 'string') {
      const matches = val.match(GUID_REGEX);
      if (matches) {
        for (const m of matches) {
          const norm = normalizeGuid(m);
          if (norm.length === 32) found.add(norm);
        }
      }
      return;
    }
    if (typeof val !== 'object' || visited.has(val)) return;
    visited.add(val);

    if (Array.isArray(val)) {
      val.forEach(visit);
      return;
    }

    const obj = val as Record<string, unknown>;
    if (typeof obj.id === 'string') visit(obj.id);
    if (typeof obj.targetId === 'string') visit(obj.targetId);
    if (typeof obj.itemId === 'string') visit(obj.itemId);
    if (obj.value !== undefined) visit(obj.value);
    if (Array.isArray(obj.targetItems)) visit(obj.targetItems);
  }

  visit(input);
  return Array.from(found);
}

function parseEntity(raw: RawGraphQLTreeNode): NormalizedEntity {
  const fieldsMap: Record<string, unknown> = {};
  const singleRefs = new Map<string, string>();
  const multiRefs = new Map<string, Set<string>>();
  const allRefIds = new Set<string>();
  const keywords = new Set<string>();

  extractKeywords(`${raw.name} ${raw.displayName || ''}`).forEach((kw) =>
    keywords.add(kw)
  );

  for (const field of raw.fields || []) {
    if (!field?.name || field.name.startsWith('__')) continue;
    fieldsMap[field.name] = field.jsonValue;

    const val = field.jsonValue;
    const strVal = (val as { value?: unknown } | undefined)?.value;
    if (typeof strVal === 'string' && !strVal.startsWith('{')) {
      extractKeywords(strVal).forEach((kw) => keywords.add(kw));
    }

    const extractedIds = extractGuids(val);
    if (extractedIds.length === 0) continue;

    if (field.name.toLowerCase() !== 'datasource') {
      extractedIds.forEach((id) => allRefIds.add(id));
    }

    if (Array.isArray(val) || extractedIds.length > 1) {
      multiRefs.set(field.name, new Set(extractedIds));
    } else {
      singleRefs.set(field.name, extractedIds[0]);
    }
  }

  return {
    id: normalizeGuid(raw.id),
    rawId: raw.id,
    name: raw.name,
    displayName: raw.displayName || raw.name,
    path: raw.path,
    urlPath: raw.url?.path,
    templateId: normalizeGuid(raw.template?.id),
    templateName: raw.template?.name || '',
    folderId: '',
    folderName: '',
    folderTemplateId: '',
    folderTemplateName: '',
    fieldsMap,
    singleRefs,
    multiRefs,
    allRefIds,
    keywords,
  };
}

function getAllEntitySlugs(entity: NormalizedEntity): string[] {
  const slugs = new Set<string>();
  const add = (val: string | undefined) => {
    if (!val) return;
    const s = normalizeSlug(val);
    if (s) slugs.add(s);
  };
  add(entity.name);
  add(entity.displayName);
  for (const rawVal of Object.values(entity.fieldsMap)) {
    const strVal = (rawVal as { value?: unknown } | undefined)?.value;
    if (
      typeof strVal === 'string' &&
      strVal.length > 0 &&
      strVal.length < 120 &&
      !strVal.startsWith('{')
    ) {
      add(strVal);
    }
  }
  return Array.from(slugs);
}

function isExcludedPath(path: string): boolean {
  const lower = path.toLowerCase();
  return (
    (lower.includes('/home/') &&
      (lower.includes('/data/') || lower.endsWith('/data'))) ||
    lower.includes('/data/lookups') ||
    lower.includes('/data/settings') ||
    lower.includes('/data/dictionary')
  );
}

function isCustomTemplateFolder(node: RawGraphQLTreeNode): boolean {
  if (!node?.path || isExcludedPath(node.path)) return false;
  const tplLower = (node.template?.name || '').toLowerCase();
  if (NON_CONTAINER_KEYWORDS.some((kw) => tplLower.includes(kw))) {
    return false;
  }
  return Boolean(node.hasChildren) || tplLower.includes('folder');
}

function isCardableEntity(entity: NormalizedEntity): boolean {
  if (isExcludedPath(entity.path)) return false;
  const tplLower = entity.templateName.toLowerCase();
  if (
    !tplLower ||
    tplLower === 'text' ||
    EXCLUDED_TEMPLATE_KEYWORDS.some((kw) => tplLower.includes(kw))
  ) {
    return false;
  }
  return Object.keys(entity.fieldsMap).length > 0;
}

function deriveSiteRootPath(itemPath: string): string {
  const lower = itemPath.toLowerCase();
  const dataIdx = lower.indexOf('/data/');
  if (dataIdx > 0) return itemPath.slice(0, dataIdx);
  const homeIdx = lower.indexOf('/home/');
  if (homeIdx > 0) return itemPath.slice(0, homeIdx);
  if (lower.endsWith('/home')) return itemPath.slice(0, -5);
  return itemPath.split('/').slice(0, 5).join('/');
}

function mergeEntityRefs(
  primary: NormalizedEntity,
  secondary?: NormalizedEntity
): NormalizedEntity {
  if (!secondary) return primary;

  const singleRefs = new Map(primary.singleRefs);
  for (const [k, v] of secondary.singleRefs.entries()) {
    if (!singleRefs.has(k)) singleRefs.set(k, v);
  }

  const multiRefs = new Map<string, Set<string>>();
  for (const [k, set] of primary.multiRefs.entries()) {
    multiRefs.set(k, new Set(set));
  }
  for (const [k, set] of secondary.multiRefs.entries()) {
    const existing = multiRefs.get(k) || new Set<string>();
    for (const id of set) existing.add(id);
    multiRefs.set(k, existing);
  }

  const allRefIds = new Set(primary.allRefIds);
  for (const id of secondary.allRefIds) allRefIds.add(id);

  const keywords = new Set(primary.keywords);
  for (const kw of secondary.keywords) keywords.add(kw);

  return {
    ...primary,
    urlPath: primary.urlPath || secondary.urlPath,
    singleRefs,
    multiRefs,
    allRefIds,
    keywords,
  };
}

function extractTimestamp(entity: NormalizedEntity): number | null {
  for (const [key, rawVal] of Object.entries(entity.fieldsMap)) {
    if (!/date/i.test(key)) continue;
    const strVal = (rawVal as { value?: string } | undefined)?.value;
    if (typeof strVal === 'string' && /^\d{4}-\d{2}-\d{2}/.test(strVal)) {
      const parsed = Date.parse(strVal);
      if (!Number.isNaN(parsed)) return parsed;
    }
  }
  return null;
}

function fieldMatchesParentTemplate(
  fieldName: string,
  parentTemplateName: string
): boolean {
  const f = singularize(fieldName.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const p = normalizeTemplateKey(parentTemplateName);
  if (!f || !p) return false;
  return f === p || f === `related${p}` || f === `parent${p}`;
}

function buildSemanticVectors(
  allEntities: NormalizedEntity[],
  entityById: Map<string, NormalizedEntity>,
  referrersByTargetId: Map<string, Set<string>>
): Map<string, Map<string, number>> {
  const numDocs = Math.max(allEntities.length, 2);
  const docFreq = new Map<string, number>();

  for (const entity of allEntities) {
    for (const kw of entity.keywords) {
      docFreq.set(kw, (docFreq.get(kw) || 0) + 1);
    }
  }

  const idf = new Map<string, number>();
  for (const [kw, df] of docFreq.entries()) {
    idf.set(kw, Math.log(1 + numDocs / df));
  }

  const pairCounts = new Map<string, Map<string, number>>();
  const termTotal = new Map<string, number>();
  let totalPairs = 0;

  for (const entity of allEntities) {
    const terms = Array.from(entity.keywords);
    if (terms.length < 2) continue;
    for (let i = 0; i < terms.length; i++) {
      const t1 = terms[i];
      termTotal.set(t1, (termTotal.get(t1) || 0) + (terms.length - 1));
      let map1 = pairCounts.get(t1);
      if (!map1) {
        map1 = new Map<string, number>();
        pairCounts.set(t1, map1);
      }
      for (let j = 0; j < terms.length; j++) {
        if (i === j) continue;
        const t2 = terms[j];
        map1.set(t2, (map1.get(t2) || 0) + 1);
        totalPairs++;
      }
    }
  }

  const ppmiNeighbors = new Map<string, Array<[string, number]>>();
  if (totalPairs > 0) {
    for (const [t1, neighbors] of pairCounts.entries()) {
      const c1 = termTotal.get(t1) || 1;
      const scored: Array<[string, number]> = [];
      for (const [t2, c12] of neighbors.entries()) {
        const c2 = termTotal.get(t2) || 1;
        const pmi = Math.log((c12 * totalPairs) / (c1 * c2));
        if (pmi > 0) {
          scored.push([t2, pmi]);
        }
      }
      scored.sort((a, b) => b[1] - a[1]);
      ppmiNeighbors.set(t1, scored.slice(0, 12));
    }
  }

  const semanticVectorsById = new Map<string, Map<string, number>>();

  for (const entity of allEntities) {
    const rawWeights = new Map<string, number>();
    const addWeightedTerms = (terms: Set<string>, hopWeight: number) => {
      for (const kw of terms) {
        const w = hopWeight * (idf.get(kw) || 1);
        rawWeights.set(kw, Math.max(rawWeights.get(kw) || 0, w));
      }
    };

    addWeightedTerms(entity.keywords, 3.0);

    const hop1Ids = referrersByTargetId.get(entity.id);
    if (hop1Ids) {
      for (const childId of hop1Ids) {
        const child = entityById.get(childId);
        if (!child) continue;
        addWeightedTerms(child.keywords, 1.5);

        const hop2Ids = referrersByTargetId.get(child.id);
        if (hop2Ids) {
          for (const grandChildId of hop2Ids) {
            if (grandChildId === entity.id) continue;
            const grandChild = entityById.get(grandChildId);
            if (grandChild) {
              addWeightedTerms(grandChild.keywords, 0.75);
            }
          }
        }
      }
    }

    const expanded = new Map<string, number>(rawWeights);
    for (const [term, weight] of rawWeights.entries()) {
      const neighbors = ppmiNeighbors.get(term);
      if (!neighbors) continue;
      for (const [neighborTerm, pmi] of neighbors) {
        const boost = weight * Math.min(pmi * 0.15, 0.45);
        expanded.set(neighborTerm, (expanded.get(neighborTerm) || 0) + boost);
      }
    }

    semanticVectorsById.set(entity.id, expanded);
  }

  return semanticVectorsById;
}

async function crawlFolderTree(
  rootPath: string,
  language: string,
  itemsQuery: string
): Promise<{ nodes: RawGraphQLTreeNode[]; folders: FolderInfo[] }> {
  const nodes: RawGraphQLTreeNode[] = [];
  const folders: FolderInfo[] = [];
  const visitedPaths = new Set<string>();

  const topNodes = await fetchAllChildren(
    rootPath,
    language,
    GET_FOLDER_HEADS_PAGE_QUERY,
    15
  ).catch(() => []);

  let frontier: RawGraphQLTreeNode[] = [];
  for (const node of topNodes) {
    if (!node?.path || isExcludedPath(node.path)) continue;
    const key = node.path.toLowerCase();
    if (visitedPaths.has(key)) continue;
    visitedPaths.add(key);

    if (isCustomTemplateFolder(node)) {
      folders.push({
        id: normalizeGuid(node.id),
        name: node.name,
        path: node.path,
        templateId: normalizeGuid(node.template?.id),
        templateName: node.template?.name || '',
      });
      frontier.push(node);
    } else {
      nodes.push(node);
    }
  }

  for (let depth = 0; depth < MAX_FOLDER_DEPTH && frontier.length > 0; depth++) {
    const childBatches = await Promise.all(
      frontier.map((folder) =>
        fetchAllChildren(folder.path, language, itemsQuery, 3).catch(() => [])
      )
    );

    const nextFrontier: RawGraphQLTreeNode[] = [];
    for (const batch of childBatches) {
      for (const child of batch) {
        if (!child?.path || isExcludedPath(child.path)) continue;
        const key = child.path.toLowerCase();
        if (visitedPaths.has(key)) continue;
        visitedPaths.add(key);

        nodes.push(child);

        if (isCustomTemplateFolder(child)) {
          folders.push({
            id: normalizeGuid(child.id),
            name: child.name,
            path: child.path,
            templateId: normalizeGuid(child.template?.id),
            templateName: child.template?.name || '',
          });
          nextFrontier.push(child);
        }
      }
    }

    frontier = nextFrontier;
  }

  return { nodes, folders };
}

async function buildSiteIndex(
  siteRootPath: string,
  language: string
): Promise<CachedSiteIndex> {
  const [dataCrawl, homeCrawl] = await Promise.all([
    crawlFolderTree(`${siteRootPath}/Data`, language, GET_DATA_ITEMS_PAGE_QUERY),
    crawlFolderTree(`${siteRootPath}/Home`, language, GET_HOME_ITEMS_PAGE_QUERY),
  ]);

  const rawDataItems = dataCrawl.nodes.map(parseEntity);
  const rawHomePages = homeCrawl.nodes.map(parseEntity);

  const folderByPathLower = new Map<string, FolderInfo>();
  for (const folder of dataCrawl.folders) {
    folderByPathLower.set(folder.path.toLowerCase(), folder);
  }

  const dataItems = rawDataItems.filter(isCardableEntity).map((item) => {
    const parentPathLower = item.path.slice(0, item.path.lastIndexOf('/')).toLowerCase();
    const folder = folderByPathLower.get(parentPathLower);
    return {
      ...item,
      folderId: folder?.id || '',
      folderName: folder?.name || item.templateName,
      folderTemplateId: folder?.templateId || '',
      folderTemplateName: folder?.templateName || `${item.templateName} Folder`,
    };
  });

  const homePages = rawHomePages.filter(isCardableEntity);
  const dataById = new Map<string, NormalizedEntity>();
  const dataBySlug = new Map<string, NormalizedEntity>();

  for (const d of dataItems) {
    dataById.set(d.id, d);
    for (const slug of getAllEntitySlugs(d)) {
      if (!dataBySlug.has(slug)) dataBySlug.set(slug, d);
    }
  }

  const dataToPageUrl = new Map<string, string>();
  const dataToHomeEntity = new Map<string, NormalizedEntity>();
  const homeToDataEntity = new Map<string, NormalizedEntity>();

  for (const pageItem of rawHomePages) {
    if (isExcludedPath(pageItem.path)) continue;
    const linkedDataId =
      pageItem.singleRefs.get('DataSource') ||
      Array.from(pageItem.allRefIds).find((id) => dataById.has(id));
    const pageSlugs = getAllEntitySlugs(pageItem);
    const parentSection = pageItem.path.split('/').slice(-2, -1)[0] || '';
    const parentKey = normalizeTemplateKey(parentSection);

    const matchedData =
      (linkedDataId && dataById.get(linkedDataId)) ||
      pageSlugs.map((s) => dataBySlug.get(s)).find((d): d is NormalizedEntity => Boolean(d)) ||
      (parentKey
        ? dataItems.find((d) => {
            if (normalizeTemplateKey(d.folderName) !== parentKey) return false;
            const dSlugs = getAllEntitySlugs(d);
            return pageSlugs.some((ps) =>
              dSlugs.some((ds) => ds.includes(ps) || ps.includes(ds))
            );
          })
        : undefined);

    if (matchedData) {
      homeToDataEntity.set(pageItem.id, matchedData);
      if (!dataToHomeEntity.has(matchedData.id)) {
        dataToHomeEntity.set(matchedData.id, pageItem);
      }
      if (pageItem.urlPath && !dataToPageUrl.has(matchedData.id)) {
        dataToPageUrl.set(matchedData.id, pageItem.urlPath);
      }
    }
  }

  const allEntities: NormalizedEntity[] = [
    ...dataItems.map((d) => mergeEntityRefs(d, dataToHomeEntity.get(d.id))),
    ...homePages
      .filter((h) => !homeToDataEntity.has(h.id))
      .map((h) => ({
        ...h,
        folderId: '',
        folderName: h.templateName,
        folderTemplateId: '',
        folderTemplateName: `${h.templateName} Folder`,
      })),
  ];

  const entityById = new Map<string, NormalizedEntity>();
  for (const entity of allEntities) {
    entityById.set(entity.id, entity);
  }
  for (const [homeId, dataEntity] of homeToDataEntity.entries()) {
    const merged = entityById.get(dataEntity.id);
    if (merged) entityById.set(homeId, merged);
  }

  const referrersByTargetId = new Map<string, Set<string>>();
  for (const entity of allEntities) {
    for (const targetId of entity.allRefIds) {
      if (targetId === entity.id) continue;
      const set = referrersByTargetId.get(targetId) || new Set<string>();
      set.add(entity.id);
      referrersByTargetId.set(targetId, set);
    }
  }

  const semanticVectorsById = buildSemanticVectors(
    allEntities,
    entityById,
    referrersByTargetId
  );

  return {
    expiresAt: Date.now() + CACHE_TTL_MS,
    allEntities,
    entityById,
    dataItems,
    dataById,
    templateFolders: dataCrawl.folders,
    dataToPageUrl,
    dataToHomeEntity,
    homeToDataEntity,
    referrersByTargetId,
    semanticVectorsById,
  };
}

async function getSiteIndex(
  siteRootPath: string,
  language: string
): Promise<CachedSiteIndex> {
  const cacheKey = `${siteRootPath.toLowerCase()}::${language.toLowerCase()}`;
  const cached = siteIndexCache.get(cacheKey);

  if (cached && cached.expiresAt > Date.now()) {
    return cached;
  }

  const refresh = () => {
    const existing = inFlightSiteIndex.get(cacheKey);
    if (existing) return existing;

    const promise = buildSiteIndex(siteRootPath, language)
      .then((index) => {
        if (index.dataItems.length > 0 || index.allEntities.length > 0) {
          siteIndexCache.set(cacheKey, index);
        }
        return index;
      })
      .finally(() => {
        inFlightSiteIndex.delete(cacheKey);
      });

    inFlightSiteIndex.set(cacheKey, promise);
    return promise;
  };

  if (cached) {
    void refresh();
    return cached;
  }

  return refresh();
}

function findCachedEntityById(
  normalizedEntityId: string,
  language: string
): { siteIndex: CachedSiteIndex; entity: NormalizedEntity } | undefined {
  if (normalizedEntityId.length !== 32) return undefined;
  const suffix = `::${language.toLowerCase()}`;

  for (const [key, index] of siteIndexCache.entries()) {
    if (!key.endsWith(suffix)) continue;
    const entity = index.entityById.get(normalizedEntityId);
    if (entity) return { siteIndex: index, entity };
  }
  return undefined;
}

function getDisplayTitle(entity: NormalizedEntity): string {
  for (const key of ['Title', 'Heading', 'PageTitle', 'Name']) {
    const val = (entity.fieldsMap[key] as { value?: string } | undefined)?.value;
    if (val?.trim()) return val.trim();
  }
  return entity.displayName || entity.name;
}

function toCarouselChildItem(
  entity: NormalizedEntity,
  dataToPageUrl: Map<string, string>
) {
  const resolvedHref = dataToPageUrl.get(entity.id) || entity.urlPath;
  const existingLink = entity.fieldsMap.CardLink as
    | { value?: { href?: string } }
    | undefined;

  return {
    id: entity.rawId,
    name: entity.name,
    displayName: entity.displayName,
    templateName: entity.templateName,
    url: resolvedHref || existingLink?.value?.href,
    fields: {
      ...entity.fieldsMap,
      ...(resolvedHref && !existingLink?.value?.href
        ? { CardLink: { value: { href: resolvedHref } } }
        : {}),
    },
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      entityId?: string;
      candidateIds?: string[];
      locale?: string;
      mode?: CarouselMode;
      childTemplate?: string;
      cardVariant?: string;
      limit?: number;
    };

    const locale = body.locale?.trim() || 'en';
    const variantFields = ['VariantName', 'Value', 'Name', 'Title'];

    const variantLookup = getCachedParamName(body.cardVariant, locale, variantFields);
    const rawChildTemplate = (body.childTemplate || '').trim();
    const childTplGuids = extractGuids(rawChildTemplate);
    const singleChildTplGuid = childTplGuids.length === 1 ? childTplGuids[0] : '';

    const cachedTplFilter =
      body.mode !== 'resolveVariant' && singleChildTplGuid
        ? resolvedTemplateFilterCache.get(
            `${singleChildTplGuid}::${locale.toLowerCase()}`
          )
        : undefined;

    const needsChildTplFetch =
      body.mode !== 'resolveVariant' &&
      Boolean(singleChildTplGuid) &&
      (!cachedTplFilter || cachedTplFilter.expiresAt <= Date.now());

    const entityId = body.entityId?.trim();
    const normalizedEntityId = normalizeGuid(entityId);
    const warmHit =
      body.mode !== 'resolveVariant' && entityId
        ? findCachedEntityById(normalizedEntityId, locale)
        : undefined;

    const needsEntityFetch =
      body.mode !== 'resolveVariant' && Boolean(entityId) && !warmHit;

    const hasAnyMetadataFetch =
      needsEntityFetch ||
      Boolean(variantLookup.needsFetchGuid) ||
      needsChildTplFetch;

    const prewarmedIndexPromise =
      !warmHit && entityId?.startsWith('/sitecore/')
        ? getSiteIndex(deriveSiteRootPath(entityId), locale)
        : undefined;

    const metaRes = hasAnyMetadataFetch
      ? await executeGraphQL<GetMetadataResponse>(GET_METADATA_QUERY, {
          entityPath: entityId || '',
          hasEntity: needsEntityFetch,
          variantPath: variantLookup.needsFetchGuid || '',
          hasVariant: Boolean(variantLookup.needsFetchGuid),
          childTplPath: needsChildTplFetch
            ? formatDashedGuid(singleChildTplGuid)
            : '',
          hasChildTpl: needsChildTplFetch,
          language: locale,
        })
      : ({} as GetMetadataResponse);

    const resolvedCardVariant =
      variantLookup.resolved ||
      extractNameFromItem(metaRes.variant, body.cardVariant, locale, variantFields);

    if (body.mode === 'resolveVariant' || !entityId) {
      return NextResponse.json({ items: [], resolvedCardVariant });
    }

    const templateFilter =
      (cachedTplFilter && cachedTplFilter.expiresAt > Date.now()
        ? cachedTplFilter.filter
        : undefined) ||
      buildTemplateFilterFromNode(metaRes.childTpl, rawChildTemplate, locale);

    let siteIndex: CachedSiteIndex;
    let currentEntity: NormalizedEntity;
    const aliasIds = new Set<string>();

    if (warmHit) {
      siteIndex = warmHit.siteIndex;
      currentEntity = warmHit.entity;
      aliasIds.add(currentEntity.id);
      const pairedHome = siteIndex.dataToHomeEntity.get(currentEntity.id);
      if (pairedHome) aliasIds.add(pairedHome.id);
      const pairedData = siteIndex.homeToDataEntity.get(normalizedEntityId);
      if (pairedData) aliasIds.add(pairedData.id);
    } else {
      if (!metaRes.current) {
        return NextResponse.json({ items: [], resolvedCardVariant });
      }
      const rawCurrent = parseEntity(metaRes.current);
      siteIndex = await (prewarmedIndexPromise ||
        getSiteIndex(deriveSiteRootPath(rawCurrent.path), locale));

      currentEntity = rawCurrent;
      aliasIds.add(rawCurrent.id);

      const candidateIds = Array.isArray(body.candidateIds) ? body.candidateIds : [];
      if (!rawCurrent.path.toLowerCase().includes('/data/')) {
        const dsTargetId = rawCurrent.singleRefs.get('DataSource');
        const candidateGuids = candidateIds
          .map(normalizeGuid)
          .filter((g) => g.length === 32);
        const candidatePaths = new Set(
          candidateIds
            .filter((c) => typeof c === 'string' && c.startsWith('/'))
            .map((c) => c.trim().toLowerCase())
        );

        const rawSlugs = getAllEntitySlugs(rawCurrent);
        const parentSection = rawCurrent.path.split('/').slice(-2, -1)[0] || '';
        const parentFolderKey = normalizeTemplateKey(parentSection);

        let linkedData =
          siteIndex.homeToDataEntity.get(rawCurrent.id) ||
          (dsTargetId && siteIndex.dataById.get(dsTargetId)) ||
          candidateGuids
            .map((g) => siteIndex.dataById.get(g))
            .find((d): d is NormalizedEntity => Boolean(d)) ||
          (candidatePaths.size > 0
            ? siteIndex.dataItems.find((d) =>
                candidatePaths.has(d.path.toLowerCase())
              )
            : undefined) ||
          Array.from(rawCurrent.allRefIds)
            .map((id) => siteIndex.dataById.get(id))
            .find((d): d is NormalizedEntity => Boolean(d)) ||
          siteIndex.dataItems.find((d) => {
            const dSlugs = getAllEntitySlugs(d);
            if (rawSlugs.some((rs) => dSlugs.includes(rs))) return true;
            if (
              parentFolderKey &&
              normalizeTemplateKey(d.folderName) === parentFolderKey
            ) {
              return rawSlugs.some((rs) =>
                dSlugs.some((ds) => ds.includes(rs) || rs.includes(ds))
              );
            }
            return false;
          });

        if (!linkedData) {
          const localCandidates = [
            ...Array.from(candidatePaths).filter((p) => p.includes('/data/')),
            ...candidateGuids
              .filter((g) => !siteIndex.entityById.has(g) && g !== rawCurrent.id)
              .map(formatDashedGuid),
          ].slice(0, 6);

          for (const localRef of localCandidates) {
            try {
              const localRes = await executeGraphQL<{ item?: RawGraphQLTreeNode }>(
                GET_SINGLE_ITEM_REFS_QUERY,
                { path: localRef, language: locale }
              );
              if (!localRes.item) continue;
              const localEntity = parseEntity(localRes.item);
              const matched = Array.from(localEntity.allRefIds)
                .map((id) => siteIndex.dataById.get(id))
                .find((d): d is NormalizedEntity => Boolean(d));
              if (matched) {
                linkedData = matched;
                break;
              }
            } catch {
              // Ignore inaccessible local datasource items
            }
          }
        }

        if (linkedData) {
          currentEntity = mergeEntityRefs(linkedData, rawCurrent);
          aliasIds.add(linkedData.id);
        }
      } else {
        const pairedHome = siteIndex.dataToHomeEntity.get(rawCurrent.id);
        if (pairedHome) {
          currentEntity = mergeEntityRefs(rawCurrent, pairedHome);
          aliasIds.add(pairedHome.id);
        }
      }
    }

    const mode: 'included' | 'related' =
      body.mode === 'related' ? 'related' : 'included';
    const limit =
      typeof body.limit === 'number' && body.limit > 0 ? body.limit : DEFAULT_LIMIT;

    const candidatePool = siteIndex.allEntities.filter(
      (c) => !aliasIds.has(c.id)
    );

    if (mode === 'included') {
      interface FolderMatch {
        entity: NormalizedEntity;
        matchedFields: string[];
        isSingleRef: boolean;
      }

      const matches: FolderMatch[] = [];

      for (const candidate of candidatePool) {
        const matchedFields = new Set<string>();
        let hasSingle = false;

        for (const [fieldName, targetId] of candidate.singleRefs.entries()) {
          if (fieldName.toLowerCase() !== 'datasource' && aliasIds.has(targetId)) {
            matchedFields.add(fieldName);
            hasSingle = true;
          }
        }

        for (const [fieldName, targetSet] of candidate.multiRefs.entries()) {
          if (fieldName.toLowerCase() === 'datasource') continue;
          for (const aliasId of aliasIds) {
            if (targetSet.has(aliasId)) {
              matchedFields.add(fieldName);
              break;
            }
          }
        }

        if (matchedFields.size > 0) {
          matches.push({
            entity: candidate,
            matchedFields: Array.from(matchedFields),
            isSingleRef: hasSingle,
          });
        }
      }

      const groupMap = new Map<
        string,
        {
          folderId: string;
          folderName: string;
          folderTemplateId: string;
          folderTemplateName: string;
          entityTemplateName: string;
          entityTemplateId: string;
          relationFields: Set<string>;
          entries: FolderMatch[];
        }
      >();

      for (const match of matches) {
        const key =
          match.entity.folderId ||
          match.entity.folderTemplateName ||
          match.entity.templateName;
        const group = groupMap.get(key) || {
          folderId: match.entity.folderId,
          folderName: match.entity.folderName || match.entity.templateName,
          folderTemplateId: match.entity.folderTemplateId,
          folderTemplateName:
            match.entity.folderTemplateName || match.entity.templateName,
          entityTemplateName: match.entity.templateName,
          entityTemplateId: match.entity.templateId,
          relationFields: new Set<string>(),
          entries: [],
        };
        match.matchedFields.forEach((f) => group.relationFields.add(f));
        group.entries.push(match);
        groupMap.set(key, group);
      }

      const allGroups = Array.from(groupMap.values());
      const currentTplKey = normalizeTemplateKey(currentEntity.templateName);
      const isSelfTemplateOverride =
        Boolean(templateFilter) &&
        (templateFilter!.templateIds.has(currentEntity.templateId) ||
          (Boolean(currentTplKey) &&
            templateFilter!.templateKeys.has(currentTplKey)));

      const filteredGroups =
        templateFilter && !isSelfTemplateOverride
          ? allGroups.filter((group) => {
              if (
                templateFilter.templateIds.has(group.entityTemplateId) ||
                templateFilter.templateIds.has(group.folderTemplateId) ||
                templateFilter.templateIds.has(group.folderId)
              ) {
                return true;
              }
              return (
                templateFilter.templateKeys.has(
                  normalizeTemplateKey(group.entityTemplateName)
                ) ||
                templateFilter.templateKeys.has(
                  normalizeTemplateKey(group.folderTemplateName)
                ) ||
                templateFilter.templateKeys.has(
                  normalizeTemplateKey(group.folderName)
                )
              );
            })
          : allGroups;

      // Only enforce ChildTemplate when it actually matches a discovered child group;
      // otherwise fall back to all matched child groups (e.g. leftover parent-template param).
      const matchingGroups =
        filteredGroups.length > 0 ? filteredGroups : allGroups;

      const rankedGroups = matchingGroups.map((group) => {
        let score = 0;
        if (
          Array.from(group.relationFields).some((f) =>
            fieldMatchesParentTemplate(f, currentEntity.templateName)
          )
        ) {
          score += 10;
        }
        if (group.entries.some((e) => e.isSingleRef)) score += 6;
        if (!group.entries.some((e) => extractTimestamp(e.entity) !== null)) {
          score += 6;
        }
        return { group, score };
      });

      rankedGroups.sort(
        (a, b) => b.score - a.score || b.group.entries.length - a.group.entries.length
      );

      const winner = rankedGroups[0]?.group;
      const items = winner
        ? [...winner.entries]
            .sort((a, b) =>
              getDisplayTitle(a.entity).localeCompare(
                getDisplayTitle(b.entity),
                locale
              )
            )
            .slice(0, limit)
            .map((e) => toCarouselChildItem(e.entity, siteIndex.dataToPageUrl))
        : [];

      return NextResponse.json({ items, resolvedCardVariant });
    }

    // Mode: 'related' — find peer entities of the same type and sort by most related
    const currentTemplateKey = normalizeTemplateKey(currentEntity.templateName);
    const peers = candidatePool.filter(
      (candidate) =>
        candidate.templateId === currentEntity.templateId ||
        (Boolean(currentTemplateKey) &&
          normalizeTemplateKey(candidate.templateName) === currentTemplateKey)
    );

    const currentReferrers = new Set<string>();
    for (const aliasId of aliasIds) {
      const refs = siteIndex.referrersByTargetId.get(aliasId);
      if (refs) refs.forEach((id) => currentReferrers.add(id));
    }

    const currentSemanticVec = new Map<string, number>(
      siteIndex.semanticVectorsById.get(currentEntity.id) || []
    );
    for (const aliasId of aliasIds) {
      const aliasVec = siteIndex.semanticVectorsById.get(aliasId);
      if (!aliasVec) continue;
      for (const [term, val] of aliasVec.entries()) {
        currentSemanticVec.set(term, Math.max(currentSemanticVec.get(term) || 0, val));
      }
    }

    const scoredPeers = peers.map((peer) => {
      let score = 0;
      const peerAliasIds = new Set<string>([peer.id]);
      const peerHome = siteIndex.dataToHomeEntity.get(peer.id);
      if (peerHome) peerAliasIds.add(peerHome.id);

      for (const peerId of peerAliasIds) {
        if (currentEntity.allRefIds.has(peerId)) {
          score += 12;
          break;
        }
      }

      for (const aliasId of aliasIds) {
        if (peer.allRefIds.has(aliasId)) {
          score += 10;
          break;
        }
      }

      const matchedTargetIds = new Set<string>();
      for (const [fieldName, targetId] of currentEntity.singleRefs.entries()) {
        if (fieldName.toLowerCase() === 'datasource') continue;
        if (peer.singleRefs.get(fieldName) === targetId) {
          score += 6;
          matchedTargetIds.add(targetId);
        }
      }

      for (const [fieldName, targetSet] of currentEntity.multiRefs.entries()) {
        if (fieldName.toLowerCase() === 'datasource') continue;
        const peerSet = peer.multiRefs.get(fieldName);
        if (!peerSet) continue;
        for (const refId of targetSet) {
          if (peerSet.has(refId)) {
            score += 4;
            matchedTargetIds.add(refId);
          }
        }
      }

      for (const refId of currentEntity.allRefIds) {
        if (!matchedTargetIds.has(refId) && peer.allRefIds.has(refId)) {
          score += 2.5;
        }
      }

      if (currentReferrers.size > 0) {
        const peerReferrers = new Set<string>();
        for (const peerId of peerAliasIds) {
          const refs = siteIndex.referrersByTargetId.get(peerId);
          if (refs) refs.forEach((id) => peerReferrers.add(id));
        }
        for (const refEntityId of currentReferrers) {
          if (!peerAliasIds.has(refEntityId) && peerReferrers.has(refEntityId)) {
            score += 3;
          }
        }
      }

      const peerSemanticVec = siteIndex.semanticVectorsById.get(peer.id);
      if (currentSemanticVec.size > 0 && peerSemanticVec && peerSemanticVec.size > 0) {
        score += cosineSimilarity(currentSemanticVec, peerSemanticVec) * 10;
      }

      return { entity: peer, score, timestamp: extractTimestamp(peer) };
    });

    scoredPeers.sort((a, b) => {
      if (Math.abs(b.score - a.score) > 1e-6) return b.score - a.score;
      if (a.timestamp !== null && b.timestamp !== null && b.timestamp !== a.timestamp) {
        return b.timestamp - a.timestamp;
      }
      return getDisplayTitle(a.entity).localeCompare(
        getDisplayTitle(b.entity),
        locale
      );
    });

    const items = scoredPeers
      .slice(0, limit)
      .map((s) => toCarouselChildItem(s.entity, siteIndex.dataToPageUrl));

    return NextResponse.json({ items, resolvedCardVariant });
  } catch (error) {
    console.error('[entity-carousel] Failed to resolve items:', error);
    return NextResponse.json({ items: [] }, { status: 200 });
  }
}