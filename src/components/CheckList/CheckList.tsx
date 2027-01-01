import React from 'react';
import { Text } from '@sitecore-content-sdk/nextjs';
import { CheckListProps } from './CheckList.props';

function parseLines(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

const CheckIcon = (): React.JSX.Element => (
  <svg
    className="mt-1 h-4 w-4 shrink-0 text-primary"
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <polyline points="4 10.5 8 14.5 16 6.5" />
  </svg>
);

export const Default = ({ fields, params }: CheckListProps): React.JSX.Element | null => {
  const items = parseLines(fields?.Items?.value);
  const hasTitle = Boolean(fields?.Title?.value);
  const hasEyebrow = Boolean(fields?.Eyebrow?.value);
  const showDivider = params?.ShowDivider === '1';

  if (!hasTitle && !hasEyebrow && items.length === 0) {
    return null;
  }

  return (
    <section
      className={`text-start ${showDivider ? 'border-t border-border pt-6' : ''}`}
    >
      {hasEyebrow && (
        <p className="eyebrow mb-2">
          <Text field={fields?.Eyebrow} />
        </p>
      )}

      {hasTitle && (
        <h2 className="mb-4 text-[clamp(1.5rem,2.5vw,2rem)] font-bold leading-[1.2] text-ink">
          <Text field={fields?.Title} />
        </h2>
      )}

      {items.length > 0 && (
        <ul className="space-y-3">
          {items.map((item, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2.5 text-[0.875rem] leading-[1.55] text-ink-muted md:text-[1rem]"
            >
              <CheckIcon />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

/**
 * Compact variant for sidebars or tighter two-column layouts (uses H3 sizing).
 */
export const Compact = ({ fields, params }: CheckListProps): React.JSX.Element | null => {
  const items = parseLines(fields?.Items?.value);
  const hasTitle = Boolean(fields?.Title?.value);
  const showDivider = params?.ShowDivider === '1';

  if (!hasTitle && items.length === 0) {
    return null;
  }

  return (
    <section
      className={`text-start ${showDivider ? 'border-t border-border pt-4' : ''}`}
    >
      {hasTitle && (
        <h3 className="mb-3 text-[1.125rem] font-bold leading-[1.3] text-ink">
          <Text field={fields?.Title} />
        </h3>
      )}

      {items.length > 0 && (
        <ul className="space-y-2">
          {items.map((item, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2 text-[0.875rem] leading-[1.55] text-ink-muted"
            >
              <CheckIcon />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};