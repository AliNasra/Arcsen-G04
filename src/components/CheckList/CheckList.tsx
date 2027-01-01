'use client';

import React from 'react';
import { RichText, useSitecore } from '@sitecore-content-sdk/nextjs';
import {
  ChecklistFieldKey,
  ChecklistFields,
  ChecklistProps,
} from './CheckList.props';

const CHECKLIST_CONFIG: Array<{ key: ChecklistFieldKey; title: string }> = [
  { key: 'Departments', title: 'Departments' },
  { key: 'Careers', title: 'Careers' },
  { key: 'EntryRequirements', title: 'Entry requirements' },
];

/**
 * Extracts clean text items from a Sitecore Rich Text HTML string.
 * Supports <li> items, <p>/<div> blocks, or <br>-separated lines.
 */
function parseRichTextItems(html?: string): string[] {
  if (!html) return [];

  const liMatches = html.match(/<li[^>]*>([\s\S]*?)<\/li>/gi);
  if (liMatches && liMatches.length > 0) {
    return liMatches
      .map((item) => item.replace(/<[^>]+>/g, '').replace(/&nbsp;/gi, ' ').trim())
      .filter(Boolean);
  }

  return html
    .replace(/<\/?(p|div)[^>]*>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

const CheckIcon = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 16 16"
    fill="none"
    className="mt-[3px] h-4 w-4 shrink-0 text-primary"
  >
    <path
      d="M3 8.5L6.5 12L13 4.5"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="square"
      strokeLinejoin="miter"
    />
  </svg>
);

export const Default = ({ params, fields, rendering }: ChecklistProps) => {
  const { page } = useSitecore();
  const isEditing = page.mode.isEditing;

  // Read directly from the Data Source item picked in Page Builder
  const dataSourceFields: ChecklistFields = fields ?? {};

  // Map whichever of Departments, Careers, or EntryRequirements exist on that item
  const mappedSections = params?.FieldName
    ? CHECKLIST_CONFIG.filter((cfg) => cfg.key === params.FieldName)
    : CHECKLIST_CONFIG.filter((cfg) => {
        const field = dataSourceFields[cfg.key];
        return Boolean(
          field && (isEditing || parseRichTextItems(field.value).length > 0)
        );
      });

  const id = params?.RenderingIdentifier;
  const styles = params?.styles ?? '';
  const showDivider = params?.ShowDivider === '1';

  if (!isEditing && mappedSections.length === 0) {
    return null;
  }

  return (
    <section
      id={id}
      className={`component checklist ${showDivider ? 'border-t border-border' : ''} ${styles}`.trim()}
      data-component={rendering?.componentName}
    >
      <div className="container-page py-6 text-start">
        {mappedSections.length === 0 && isEditing ? (
          <p className="text-sm leading-[1.55] text-ink-muted">
            Select a <strong>Faculty</strong> or <strong>Program</strong> data
            source item containing <code>Departments</code>,{' '}
            <code>Careers</code>, or <code>EntryRequirements</code>.
          </p>
        ) : (
          <div className="space-y-8">
            {mappedSections.map(({ key, title }) => {
              const activeField = dataSourceFields[key];
              const heading =
                params?.FieldName && params?.Title ? params.Title : title;
              const items = parseRichTextItems(activeField?.value);

              if (!isEditing && items.length === 0) {
                return null;
              }

              return (
                <div key={key}>
                  <h2 className="text-[clamp(1.5rem,2.5vw,2rem)] font-bold leading-[1.2] text-ink">
                    {heading}
                  </h2>

                  {isEditing ? (
                    <div className="mt-4 text-sm leading-[1.55] text-ink-muted">
                      {activeField ? (
                        <RichText field={activeField} />
                      ) : (
                        <p>
                          Field <code>{key}</code> is empty on this data source
                          item.
                        </p>
                      )}
                    </div>
                  ) : (
                    <ul className="mt-4 space-y-3" role="list">
                      {items.map((item, index) => (
                        <li
                          key={`${key}-${index}`}
                          className="flex items-start gap-3 text-sm leading-[1.55] text-ink-muted"
                        >
                          <CheckIcon />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
