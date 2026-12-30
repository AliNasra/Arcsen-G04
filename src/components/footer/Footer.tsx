import React, { JSX } from 'react';
import {
  Field,
  FieldMetadata,
  LinkField,
  Text,
} from '@sitecore-content-sdk/nextjs';
import { CompatibleLink } from 'components/content-sdk/CompatibleLink';
import { queryEdgeGraphQL } from 'lib/edge-graphql';
import {
  FooterChildItem,
  FooterFields,
  FooterLinkItem,
  FooterProps,
} from './footer.props';

const MAX_BRAND_NAME = 60;
const MAX_BRAND_DESCRIPTION = 240;
const MAX_COPYRIGHT_TEXT = 160;
const MAX_COLUMN_HEADING = 40;

const FOOTER_GRAPHQL_QUERY = `
  query FooterData($itemId: String!, $language: String!) {
    footer: item(path: $itemId, language: $language) {
      brandName: field(name: "BrandName") { jsonValue }
      brandDescription: field(name: "BrandDescription") { jsonValue }
      copyrightText: field(name: "CopyrightText") { jsonValue }
      children {
        results {
          id
          name
          displayName
          template { name }
          heading: field(name: "Heading") { jsonValue }
          link: field(name: "Link") { jsonValue }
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
    }
  }
`;

interface FooterGraphQLResponse {
  footer?: {
    brandName?: { jsonValue?: Field<string> };
    brandDescription?: { jsonValue?: Field<string> };
    copyrightText?: { jsonValue?: Field<string> };
    children?: {
      results?: Array<{
        id: string;
        name?: string;
        displayName?: string;
        template?: { name?: string };
        heading?: { jsonValue?: Field<string> };
        link?: { jsonValue?: LinkField };
        children?: {
          results?: Array<{
            id: string;
            name?: string;
            displayName?: string;
            label?: { jsonValue?: Field<string> };
            link?: { jsonValue?: LinkField };
          }>;
        };
      }>;
    };
  };
}

function clampText(value: string | undefined, maxLength: number): string {
  if (!value) return '';
  return value.length > maxLength ? value.slice(0, maxLength) : value;
}

function isLegalLinkItem(item: FooterChildItem): boolean {
  const tpl = item.templateName?.toLowerCase() ?? '';
  if (tpl.includes('legallink')) return true;
  if (tpl.includes('footercolumn')) return false;
  return Boolean(item.fields?.Link && !item.fields?.Heading);
}

function isFooterColumnItem(item: FooterChildItem): boolean {
  const tpl = item.templateName?.toLowerCase() ?? '';
  if (tpl.includes('footercolumn')) return true;
  if (tpl.includes('legallink')) return false;
  return Boolean(item.fields?.Heading || extractColumnLinks(item).length > 0);
}

function extractColumnLinks(column: FooterChildItem): FooterLinkItem[] {
  if (Array.isArray(column.items)) return column.items;
  if (Array.isArray(column.fields?.items)) return column.fields.items;
  if (Array.isArray(column.children)) return column.children;
  if (column.children && Array.isArray(column.children.results)) {
    return column.children.results;
  }
  return [];
}

function getLinkLabel(item: FooterLinkItem): string {
  return (
    item.fields?.Link?.value?.text ||
    item.fields?.Label?.value ||
    item.fields?.Title?.value ||
    item.fields?.Text?.value ||
    item.displayName ||
    item.name ||
    ''
  );
}

function resolveLinkField(item: FooterLinkItem): (LinkField & FieldMetadata) | undefined {
  const link = item.fields?.Link as (LinkField & FieldMetadata) | undefined;
  if (link?.value?.href || link?.metadata) {
    return link;
  }
  if (item.url) {
    return {
      value: {
        href: item.url,
        text: getLinkLabel(item),
      },
    };
  }
  return undefined;
}

async function resolveFooterFields(
  fields: FooterFields | undefined,
  dataSource: string | undefined,
  language: string
): Promise<FooterFields> {
  const existingItems = fields?.items ?? [];
  const hasOwnFields = Boolean(
    fields?.BrandName?.value || fields?.BrandDescription?.value || fields?.CopyrightText?.value
  );
  const hasNestedLinks = existingItems.some(
    (item) => isFooterColumnItem(item) && extractColumnLinks(item).length > 0
  );

  // Use Layout Service data directly if it already includes parent fields & nested links
  if ((hasOwnFields && hasNestedLinks) || !dataSource) {
    return fields ?? {};
  }

  const data = await queryEdgeGraphQL<FooterGraphQLResponse>(FOOTER_GRAPHQL_QUERY, {
    itemId: dataSource,
    language,
  });

  const footer = data?.footer;
  if (!footer) {
    return fields ?? {};
  }

  const resolvedItems: FooterChildItem[] =
    footer.children?.results?.map((child) => ({
      id: child.id,
      name: child.name,
      displayName: child.displayName,
      templateName: child.template?.name,
      fields: {
        Heading: child.heading?.jsonValue,
        Link: child.link?.jsonValue,
      },
      items:
        child.children?.results?.map((linkChild) => ({
          id: linkChild.id,
          name: linkChild.name,
          displayName: linkChild.displayName,
          fields: {
            Label: linkChild.label?.jsonValue,
            Link: linkChild.link?.jsonValue,
          },
        })) ?? [],
    })) ?? existingItems;

  return {
    BrandName: footer.brandName?.jsonValue ?? fields?.BrandName,
    BrandDescription: footer.brandDescription?.jsonValue ?? fields?.BrandDescription,
    CopyrightText: footer.copyrightText?.jsonValue ?? fields?.CopyrightText,
    items: resolvedItems,
  };
}

export const Default = async ({
  params,
  fields,
  rendering,
  page,
}: FooterProps): Promise<JSX.Element> => {
  const isEditing = Boolean(page?.mode?.isEditing);
  const language = page?.locale || page?.layout?.sitecore?.context?.language || 'en';
  const resolvedFields = isEditing
    ? (fields ?? {})
    : await resolveFooterFields(fields, rendering?.dataSource, language);

  const items = resolvedFields.items ?? [];
  const columns = items.filter(isFooterColumnItem);
  const legalLinks = items.filter(isLegalLinkItem);

  const brandNameField = resolvedFields.BrandName;
  const brandDescriptionField = resolvedFields.BrandDescription;
  const copyrightField = resolvedFields.CopyrightText;

  const brandNameRaw = brandNameField?.value ? String(brandNameField.value) : '';
  const brandDescriptionRaw = brandDescriptionField?.value
    ? String(brandDescriptionField.value)
    : '';
  const copyrightRaw = copyrightField?.value ? String(copyrightField.value) : '';

  const showBrandName = Boolean(brandNameRaw) || isEditing;
  const showBrandDescription = Boolean(brandDescriptionRaw) || isEditing;
  const showCopyright = Boolean(copyrightRaw) || isEditing;

  const renderingId = params?.RenderingIdentifier;
  const componentStyles =
    `component footer w-full bg-chrome-bg text-chrome-text ${params?.styles ?? ''}`.trim();

  return (
    <footer
      id={renderingId}
      className={componentStyles}
      data-component="Footer"
    >
      {/* Main Footer Columns */}
      <div className="container-page py-12 md:py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-[minmax(260px,1.8fr)_repeat(3,1fr)]">
          {/* University Identity */}
          <div className="text-start">
            {showBrandName && (
              <p className="m-0 text-[1.125rem] font-bold leading-[1.3] tracking-[-0.01em] text-chrome-text">
                {isEditing || brandNameRaw.length <= MAX_BRAND_NAME ? (
                  <Text field={brandNameField} />
                ) : (
                  clampText(brandNameRaw, MAX_BRAND_NAME)
                )}
              </p>
            )}

            {showBrandDescription && (
              <p className="mt-3 max-w-[38ch] text-sm leading-[1.55] text-chrome-muted">
                {isEditing || brandDescriptionRaw.length <= MAX_BRAND_DESCRIPTION ? (
                  <Text field={brandDescriptionField} />
                ) : (
                  clampText(brandDescriptionRaw, MAX_BRAND_DESCRIPTION)
                )}
              </p>
            )}
          </div>

          {/* Link Columns */}
          {columns.map((column) => {
            const headingField = column.fields?.Heading;
            const headingRaw = headingField?.value
              ? String(headingField.value)
              : column.displayName || column.name || '';
            const columnLinks = extractColumnLinks(column);

            return (
              <nav
                key={column.id}
                aria-label={headingRaw || 'Footer links'}
                className="text-start"
              >
                <h2 className="m-0 mb-4 text-[11px] font-bold uppercase tracking-[0.08em] text-accent">
                  {isEditing || headingRaw.length <= MAX_COLUMN_HEADING ? (
                    headingField?.value || isEditing ? (
                      <Text field={headingField} />
                    ) : (
                      headingRaw
                    )
                  ) : (
                    clampText(headingRaw, MAX_COLUMN_HEADING)
                  )}
                </h2>

                {columnLinks.length > 0 && (
                  <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                    {columnLinks.map((linkItem) => {
                      const label = getLinkLabel(linkItem);
                      const linkField = resolveLinkField(linkItem);
                      const labelField = linkItem.fields?.Label;

                      if (!label && !linkField && !isEditing) {
                        return null;
                      }

                      return (
                        <li key={linkItem.id}>
                          {linkField ? (
                            <CompatibleLink
                              field={linkField}
                              editable={isEditing}
                              className="rounded-[2px] text-sm text-chrome-muted transition-colors hover:text-chrome-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                            >
                              {labelField?.value || isEditing ? (
                                <Text field={labelField} />
                              ) : (
                                label
                              )}
                            </CompatibleLink>
                          ) : (
                            <span className="text-sm text-chrome-muted">
                              {labelField?.value || isEditing ? (
                                <Text field={labelField} />
                              ) : (
                                label
                              )}
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </nav>
            );
          })}
        </div>
      </div>

      {/* Bottom Legal Bar */}
      {(showCopyright || legalLinks.length > 0) && (
        <div className="border-t border-chrome-border">
          <div className="container-page flex flex-col items-start justify-between gap-4 py-5 text-[12px] text-chrome-muted sm:flex-row sm:items-center">
            {showCopyright && (
              <p className="m-0 text-start">
                {isEditing || copyrightRaw.length <= MAX_COPYRIGHT_TEXT ? (
                  <Text field={copyrightField} />
                ) : (
                  clampText(copyrightRaw, MAX_COPYRIGHT_TEXT)
                )}
              </p>
            )}

            {legalLinks.length > 0 && (
              <nav
                aria-label="Legal links"
                className="flex flex-wrap items-center sm:ms-auto"
              >
                <ul className="m-0 flex list-none flex-wrap items-center gap-x-2 gap-y-1 p-0">
                  {legalLinks.map((legalItem, index) => {
                    const label = getLinkLabel(legalItem);
                    const linkField = resolveLinkField(legalItem);

                    if (!label && !linkField && !isEditing) {
                      return null;
                    }

                    return (
                      <li
                        key={legalItem.id}
                        className="inline-flex items-center gap-2"
                      >
                        {index > 0 && (
                          <span aria-hidden="true" className="select-none">
                            ·
                          </span>
                        )}
                        {linkField ? (
                          <CompatibleLink
                            field={linkField}
                            editable={isEditing}
                            className="rounded-[2px] text-chrome-muted transition-colors hover:text-chrome-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                          >
                            {label}
                          </CompatibleLink>
                        ) : (
                          <span>{label}</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </nav>
            )}
          </div>
        </div>
      )}
    </footer>
  );
};

export default Default;
