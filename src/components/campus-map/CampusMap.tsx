'use client';

import React, { JSX, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import 'leaflet/dist/leaflet.css';
import {
  Field,
  Text,
  useSitecore,
  withDatasourceCheck,
} from '@sitecore-content-sdk/nextjs';
import { CompatibleLink } from 'components/content-sdk/CompatibleLink';
import {
  CampusMapProps,
  MappedSite,
  SiteChildItem,
} from './campus-map.props';

const DEFAULT_ZOOM_FALLBACK = 12;
const DEFAULT_ZOOM_REGEX = /^([1-9]|1\d|20)$/;

const CampusMapCanvas = dynamic(() => import('./CampusMapCanvas.dev'), {
  ssr: false,
  loading: () => (
    <div
      className="flex h-full min-h-[440px] w-full items-center justify-center bg-surface-subtle text-sm text-ink-muted"
      role="status"
    >
      Loading campus map…
    </div>
  ),
});

/**
 * Validates `DefaultZoom` rendering parameter against `^([1-9]|1\d|20)$`.
 */
export function parseDefaultZoom(raw?: string): number {
  const trimmed = raw?.trim() ?? '';
  if (DEFAULT_ZOOM_REGEX.test(trimmed)) {
    return Number.parseInt(trimmed, 10);
  }
  return DEFAULT_ZOOM_FALLBACK;
}

/**
 * Parses a Latitude or Longitude field value and checks geographic bounds.
 */
export function parseCoordinate(
  field: Field<string | number> | undefined,
  min: number,
  max: number
): number | null {
  const raw = field?.value;
  if (raw === undefined || raw === null || raw === '') return null;
  const parsed = typeof raw === 'number' ? raw : Number.parseFloat(String(raw).trim());
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    return null;
  }
  return parsed;
}

interface SiteCardCompactProps {
  item: SiteChildItem;
  isActive: boolean;
  isEditing: boolean;
  hasCoords: boolean;
  lat: number | null;
  lng: number | null;
  onSelect: () => void;
}

const SiteCardCompact = ({
  item,
  isActive,
  isEditing,
  hasCoords,
  lat,
  lng,
  onSelect,
}: SiteCardCompactProps): JSX.Element => {
  const titleField = item.fields?.Title ?? item.fields?.Name;
  const addressField = item.fields?.AddressText ?? item.fields?.Address;
  const workingSystemField =
    item.fields?.WorkingSystem ?? item.fields?.Hours ?? item.fields?.Schedule;
  const phoneField = item.fields?.Phone;
  const directionsField = item.fields?.CardLink ?? item.fields?.DirectionsLink;

  const fallbackDirectionsUrl =
    hasCoords && lat !== null && lng !== null
      ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
      : undefined;

  const showAddress = Boolean(addressField?.value) || isEditing;
  const showWorkingSystem = Boolean(workingSystemField?.value) || isEditing;
  const showPhone = Boolean(phoneField?.value) || isEditing;
  const hasDirectionsField = Boolean(directionsField?.value?.href) || isEditing;

  return (
    <div
      role="button"
      tabIndex={hasCoords ? 0 : -1}
      aria-pressed={hasCoords ? isActive : undefined}
      onClick={() => {
        if (hasCoords) onSelect();
      }}
      onKeyDown={(event) => {
        if ((event.key === 'Enter' || event.key === ' ') && hasCoords) {
          event.preventDefault();
          onSelect();
        }
      }}
      className={[
        'flex w-full flex-col gap-1.5 rounded-none border p-5 text-start transition-colors',
        hasCoords ? 'cursor-pointer' : 'cursor-default',
        isActive
          ? 'border-primary border-s-[3px] border-s-accent bg-surface'
          : 'border-border bg-surface hover:border-ink',
      ].join(' ')}
    >
      <h3 className="m-0 text-[1.0625rem] font-bold leading-[1.3] text-ink">
        {titleField?.value || isEditing ? (
          <Text field={titleField} />
        ) : (
          item.displayName || item.name || 'Campus location'
        )}
      </h3>

      {showAddress && (
        <p className="m-0 flex items-start gap-1.5 text-[13px] leading-[1.5] text-ink-muted">
          <svg
            className="mt-[3px] shrink-0 text-ink-muted"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            aria-hidden="true"
          >
            <path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11Z" />
            <circle cx="12" cy="10" r="2.5" />
          </svg>
          <Text field={addressField} />
        </p>
      )}

      {showWorkingSystem && (
        <p className="m-0 text-[13px] leading-[1.5] text-ink-muted">
          <Text field={workingSystemField} />
        </p>
      )}

      {(hasDirectionsField || fallbackDirectionsUrl || showPhone) && (
        <div
          className="mt-1.5 flex flex-wrap items-center gap-3 text-[13px]"
          onClick={(event) => event.stopPropagation()}
        >
          {directionsField?.value?.href || (isEditing && directionsField) ? (
            <CompatibleLink
              field={directionsField}
              editable={isEditing}
              className="btn-link"
            >
              <span>{directionsField.value?.text || 'Directions'}</span>
              <span aria-hidden="true" className="rtl:rotate-180">
                →
              </span>
            </CompatibleLink>
          ) : (
            fallbackDirectionsUrl && (
              <a
                href={fallbackDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-link"
              >
                <span>Directions</span>
                <span aria-hidden="true" className="rtl:rotate-180">
                  →
                </span>
              </a>
            )
          )}

          {showPhone && (
            <span className="font-semibold text-ink [direction:ltr] [unicode-bidi:isolate]">
              <Text field={phoneField} />
            </span>
          )}
        </div>
      )}
    </div>
  );
};

const CampusMapBase = ({ params, fields }: CampusMapProps): JSX.Element => {
  const { page } = useSitecore();
  const isEditing = Boolean(page?.mode?.isEditing);
  const items = useMemo(() => fields?.items ?? [], [fields?.items]);
  const defaultZoom = useMemo(
    () => parseDefaultZoom(params?.DefaultZoom),
    [params?.DefaultZoom]
  );

  const mappedSites: MappedSite[] = useMemo(() => {
    return items
      .map((item): MappedSite | null => {
        const lat = parseCoordinate(item.fields?.Latitude, -90, 90);
        const lng = parseCoordinate(item.fields?.Longitude, -180, 180);
        if (lat === null || lng === null) return null;

        const name =
          item.fields?.Title?.value ||
          item.fields?.Name?.value ||
          item.displayName ||
          item.name ||
          'Campus location';

        const address =
          item.fields?.AddressText?.value || item.fields?.Address?.value || '';

        const tagLabel =
          item.fields?.Tag?.fields?.Label?.value ||
          item.fields?.Tag?.displayName ||
          item.fields?.Tag?.name;

        return {
          id: item.id,
          name,
          address,
          tagLabel,
          lat,
          lng,
        };
      })
      .filter((site): site is MappedSite => site !== null);
  }, [items]);

  const [selectedSiteId, setSelectedSiteId] = useState<string | null>(null);
  const activeSiteId =
    selectedSiteId && mappedSites.some((site) => site.id === selectedSiteId)
      ? selectedSiteId
      : (mappedSites[0]?.id ?? null);

  const componentStyles = `component campus-map w-full bg-surface-subtle section-band ${params?.styles ?? ''}`.trim();
  const renderingId = params?.RenderingIdentifier;
  const headingId = renderingId ? `${renderingId}-heading` : 'campus-map-heading';

  return (
    <section
      id={renderingId}
      className={componentStyles}
      aria-labelledby={headingId}
      data-component="CampusMap"
    >
      <div className="container-page">
        <header className="mb-8">
          <p className="eyebrow mb-2">
            {fields?.Eyebrow?.value || isEditing ? (
              <Text field={fields?.Eyebrow} />
            ) : (
              'GETTING HERE'
            )}
          </p>
          <h2
            id={headingId}
            className="m-0 text-[clamp(1.5rem,2.5vw,2rem)] font-bold leading-[1.2] text-ink"
          >
            {fields?.Heading?.value || isEditing ? (
              <Text field={fields?.Heading} />
            ) : (
              'Campus buildings and shuttle stops.'
            )}
          </h2>
        </header>

        {items.length === 0 ? (
          <div className="rounded-none border border-border bg-surface-subtle p-6 text-sm text-ink-muted">
            No campus locations found under the assigned <code>/Data/Site</code> datasource.
          </div>
        ) : (
          <div className="grid w-full grid-cols-1 items-stretch gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
            {/* Compact Site Cards */}
            <ul
              className="m-0 flex list-none flex-col gap-4 p-0"
              aria-label="Campus locations"
            >
              {items.map((item) => {
                const lat = parseCoordinate(item.fields?.Latitude, -90, 90);
                const lng = parseCoordinate(item.fields?.Longitude, -180, 180);
                const hasCoords = lat !== null && lng !== null;

                return (
                  <li key={item.id}>
                    <SiteCardCompact
                      item={item}
                      isActive={item.id === activeSiteId}
                      isEditing={isEditing}
                      hasCoords={hasCoords}
                      lat={lat}
                      lng={lng}
                      onSelect={() => setSelectedSiteId(item.id)}
                    />
                  </li>
                );
              })}
            </ul>

            {/* Interactive Campus Map */}
            <div
              className="relative isolate z-0 h-[440px] w-full overflow-hidden rounded-none border border-border bg-surface-subtle lg:h-full lg:min-h-[440px]"
              aria-label="Interactive campus map"
            >
              {mappedSites.length > 0 ? (
                <CampusMapCanvas
                  sites={mappedSites}
                  activeSiteId={activeSiteId}
                  defaultZoom={defaultZoom}
                  onSelectSite={setSelectedSiteId}
                />
              ) : (
                <div className="flex h-full min-h-[440px] w-full items-center justify-center bg-surface-subtle p-6 text-center text-sm text-ink-muted">
                  No valid Latitude and Longitude coordinates found under{' '}
                  <code>/Data/Site</code>.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export const Default = withDatasourceCheck()<CampusMapProps>(CampusMapBase);
export default Default;
