'use client';

import React, { JSX, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useMessages } from 'next-intl';
import {
  NextImage as ContentSdkImage,
  Text as ContentSdkText,
  useSitecore,
} from '@sitecore-content-sdk/nextjs';
import {
  BreadcrumbItem,
  HeroFields,
  HeroProps,
  RouteAncestor,
  DroplinkField,
} from './Hero.props';

/**
 * Reads dictionary phrases via next-intl's useMessages(), supporting both
 * flat dotted keys and nested objects at root or inside any top-level
 * site namespace wrapper (e.g. CHU / chu), plus {0} placeholder replacement.
 */
function useDictionary() {
  const messages = useMessages() as Record<string, unknown> | undefined;

  const lookup = (obj: Record<string, unknown>, key: string): unknown => {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      return obj[key];
    }

    return key.split('.').reduce<unknown>((acc, part) => {
      if (
        acc &&
        typeof acc === 'object' &&
        part in (acc as Record<string, unknown>)
      ) {
        return (acc as Record<string, unknown>)[part];
      }
      return undefined;
    }, obj);
  };

  return (key: string, params?: Record<string, string | number>): string => {
    let raw: unknown;

    if (messages) {
      raw = lookup(messages, key);

      // Check inside any top-level namespace wrapper (e.g. messages.CHU or messages.chu)
      if (raw === undefined) {
        for (const value of Object.values(messages)) {
          if (value && typeof value === 'object' && !Array.isArray(value)) {
            const found = lookup(value as Record<string, unknown>, key);
            if (typeof found === 'string' && found.length > 0) {
              raw = found;
              break;
            }
          }
        }
      }
    }

    let text = typeof raw === 'string' && raw.length > 0 ? raw : key;

    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
      });
    }

    return text;
  };
}

/**
 * Resolves fields from an assigned datasource (HeroBanner / EntityPage)
 * with fallback to the current route item fields.
 */
function useResolvedFields(datasourceFields?: HeroFields): HeroFields {
  const { page } = useSitecore();
  const route = page?.layout?.sitecore?.route;
  const routeFields = (route?.fields || {}) as HeroFields;

  return {
    DataSource: datasourceFields?.DataSource ?? routeFields.DataSource,
    Eyebrow: datasourceFields?.Eyebrow ?? routeFields.Eyebrow,
    Title:
      datasourceFields?.Title ??
      routeFields.Title ?? {
        value: route?.displayName || route?.name || '',
      },
    HeroSubtitle: datasourceFields?.HeroSubtitle ?? routeFields.HeroSubtitle,
    HeroImage: datasourceFields?.HeroImage ?? routeFields.HeroImage,
    MetaItems: datasourceFields?.MetaItems ?? routeFields.MetaItems,
    Stats: datasourceFields?.Stats ?? routeFields.Stats,
    FilterChips: datasourceFields?.FilterChips ?? routeFields.FilterChips,
    SearchPlaceholder:
      datasourceFields?.SearchPlaceholder ?? routeFields.SearchPlaceholder,

    // Faculty
    Tag: datasourceFields?.Tag ?? routeFields.Tag,
    StudentNumber: datasourceFields?.StudentNumber ?? routeFields.StudentNumber,
    TeachingStaff: datasourceFields?.TeachingStaff ?? routeFields.TeachingStaff,
    IndustryPartners:
      datasourceFields?.IndustryPartners ?? routeFields.IndustryPartners,

    // Program
    Faculty: datasourceFields?.Faculty ?? routeFields.Faculty,
    DegreeLevel: datasourceFields?.DegreeLevel ?? routeFields.DegreeLevel,
    DurationYears: datasourceFields?.DurationYears ?? routeFields.DurationYears,
    StudyMode: datasourceFields?.StudyMode ?? routeFields.StudyMode,
    InstructionLanguage:
      datasourceFields?.InstructionLanguage ?? routeFields.InstructionLanguage,
    Intake: datasourceFields?.Intake ?? routeFields.Intake,
    TuitionFees: datasourceFields?.TuitionFees ?? routeFields.TuitionFees,
  };
}

function useRouteBreadcrumbs(): BreadcrumbItem[] {
  const { page } = useSitecore();
  const route = page?.layout?.sitecore?.route as
    | {
        name?: string;
        displayName?: string;
        ancestors?: RouteAncestor[];
      }
    | undefined;

  const ancestors = route?.ancestors ?? [];
  return [
    ...ancestors.map((a) => ({
      label: a.displayName || a.name,
      href: a.url?.path || '/',
    })),
    { label: route?.displayName || route?.name || '', href: '' },
  ].filter((item) => Boolean(item.label));
}

const Breadcrumbs = ({ show }: { show: boolean }) => {
  const items = useRouteBreadcrumbs();
  if (!show || items.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className="mb-4 text-[13px] text-ink-muted">
      {items.map((item, idx) => (
        <span key={`${item.label}-${idx}`}>
          {idx > 0 && (
            <span aria-hidden="true" className="mx-2 text-ink-muted">
              /
            </span>
          )}
          {item.href && idx < items.length - 1 ? (
            <Link
              href={item.href}
              className="text-primary transition-colors hover:text-primary-hover"
            >
              {item.label}
            </Link>
          ) : (
            <span aria-current="page" className="text-ink-muted">
              {item.label}
            </span>
          )}
        </span>
      ))}
    </nav>
  );
};

export const PageHeaderWithFilter = (props: HeroProps): JSX.Element => {
  const router = useRouter();
  const t = useDictionary();
  const { page } = useSitecore();
  const fields = useResolvedFields(props.fields);
  const [faculty, setFaculty] = useState('');
  const [degree, setDegree] = useState('');
  const [language, setLanguage] = useState('');

  const isEditing = page?.mode?.isEditing ?? false;
  const missingDatasource = !props.fields?.Title?.value;

  const handleProgramSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (faculty) params.set('faculty', faculty);
    if (degree) params.set('degree', degree);
    if (language) params.set('language', language);

    const qs = params.toString();
    router.push(qs ? `/programs?${qs}` : '/programs');
  };

  if (isEditing && missingDatasource) {
    return (
      <section className="section-band border-b border-border bg-surface-subtle text-start">
        <div className="container-page">
          <div className="rounded-none border border-border bg-surface p-6 text-sm text-ink-muted">
            Assign a <strong className="text-ink">HeroBanner</strong> datasource
            from <code className="text-primary">./Data</code> or{' '}
            <code className="text-primary">Data/Hero</code> for the Default Home
            Hero variant.
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      className={`section-band relative overflow-hidden border-b border-border bg-ink text-start text-bg ${props.params?.styles || ''}`}
    >
      {fields.HeroImage?.value?.src && (
        <div className="pointer-events-none absolute inset-0">
          <ContentSdkImage
            field={fields.HeroImage}
            className="h-full w-full object-cover opacity-30"
          />
          <div className="absolute inset-0 bg-ink/60" />
        </div>
      )}

      <div className="container-page relative z-10">
        {fields.Eyebrow?.value && (
          <div className="eyebrow mb-4 text-accent">
            <ContentSdkText field={fields.Eyebrow} />
          </div>
        )}
        <h1 className="m-0 max-w-2xl text-[clamp(2rem,4vw,3rem)] font-bold leading-[1.1] tracking-[-0.02em] text-bg">
          <ContentSdkText field={fields.Title} />
        </h1>
        {fields.HeroSubtitle?.value && (
          <p className="mt-4 max-w-xl text-base leading-[1.55] text-surface-subtle">
            <ContentSdkText field={fields.HeroSubtitle} />
          </p>
        )}

        <form
          onSubmit={handleProgramSearch}
          aria-label="Program Finder"
          className="mt-10 grid max-w-4xl grid-cols-1 items-end gap-4 rounded-none border border-border bg-surface p-4 text-ink md:grid-cols-[1fr_1fr_1fr_auto]"
        >
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="hero-faculty"
              className="text-[12px] font-semibold text-ink"
            >
              {t('Finder.Label.Faculty')}
            </label>
            <select
              id="hero-faculty"
              className="input-field"
              value={faculty}
              onChange={(e) => setFaculty(e.target.value)}
            >
              <option value="">{t('Finder.Placeholder.AllFaculties')}</option>
              <option value="engineering">Engineering</option>
              <option value="business">Business</option>
              <option value="computer-science">Computer Science</option>
              <option value="medicine">Medicine</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="hero-degree"
              className="text-[12px] font-semibold text-ink"
            >
              {t('Finder.Label.DegreeLevel')}
            </label>
            <select
              id="hero-degree"
              className="input-field"
              value={degree}
              onChange={(e) => setDegree(e.target.value)}
            >
              <option value="">{t('Finder.Placeholder.AnyLevel')}</option>
              <option value="undergraduate">Undergraduate</option>
              <option value="postgraduate">Postgraduate</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="hero-language"
              className="text-[12px] font-semibold text-ink"
            >
              {t('Finder.Label.LanguageOfStudy')}
            </label>
            <select
              id="hero-language"
              className="input-field"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              <option value="">{t('Finder.Placeholder.AnyLanguage')}</option>
              <option value="en">{t('Header.Language.English')}</option>
              <option value="ar">{t('Header.Language.Arabic')}</option>
            </select>
          </div>

          <button
            type="submit"
            className="btn-accent h-[44px] gap-2 whitespace-nowrap px-6"
          >
            <svg
              aria-hidden="true"
              className="h-4 w-4 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            {t('Finder.Button.FindPrograms')}
          </button>
        </form>
      </div>
    </section>
  );
};

export const PageHeader = (props: HeroProps): JSX.Element => {
  const fields = useResolvedFields(props.fields);
  const showBreadcrumbs = props.params?.ShowBreadcrumbs !== '0';

  return (
    <section
      className={`border-b border-border bg-surface-subtle py-10 text-start md:py-16 ${props.params?.styles || ''}`}
    >
      <div className="container-page">
        <Breadcrumbs show={showBreadcrumbs} />
        {fields.Eyebrow?.value && (
          <div className="eyebrow mb-2">
            <ContentSdkText field={fields.Eyebrow} />
          </div>
        )}
        <h1 className="m-0 max-w-3xl text-[clamp(2rem,4vw,3rem)] font-bold leading-[1.1] tracking-[-0.02em] text-ink">
          <ContentSdkText field={fields.Title} />
        </h1>
        {fields.HeroSubtitle?.value && (
          <p className="mt-4 max-w-2xl text-base leading-[1.55] text-ink-muted">
            <ContentSdkText field={fields.HeroSubtitle} />
          </p>
        )}
      </div>
    </section>
  );
};

export const PageHeaderWithSearch = (props: HeroProps): JSX.Element => {
  const router = useRouter();
  const t = useDictionary();
  const fields = useResolvedFields(props.fields);
  const [q, setQ] = useState('');
  const [activeChip, setActiveChip] = useState('all');
  const showBreadcrumbs = props.params?.ShowBreadcrumbs !== '0';

  const chips = fields.FilterChips?.length
    ? fields.FilterChips
    : [
        { label: t('Filter.All'), value: 'all' },
        { label: t('Faq.Tab.Requirements'), value: 'requirements' },
        { label: t('Faq.Tab.FeesAndScholarships'), value: 'fees' },
        {
          label: t('Footer.Link.InternationalStudents'),
          value: 'international',
        },
      ];

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    const trimmed = q.trim();
    if (trimmed) params.set('q', trimmed);
    if (activeChip && activeChip !== 'all') params.set('category', activeChip);

    const qs = params.toString();
    router.push(qs ? `/search?${qs}` : '/search');
  };

  return (
    <section
      className={`border-b border-border bg-surface-subtle py-10 text-start md:py-16 ${props.params?.styles || ''}`}
    >
      <div className="container-page">
        <Breadcrumbs show={showBreadcrumbs} />
        {fields.Eyebrow?.value && (
          <div className="eyebrow mb-2 text-accent">
            <ContentSdkText field={fields.Eyebrow} />
          </div>
        )}
        <h1 className="m-0 max-w-3xl text-[clamp(2rem,4vw,3rem)] font-bold leading-[1.1] tracking-[-0.02em] text-ink">
          <ContentSdkText field={fields.Title} />
        </h1>
        {fields.HeroSubtitle?.value && (
          <p className="mt-4 max-w-2xl text-base leading-[1.55] text-ink-muted">
            <ContentSdkText field={fields.HeroSubtitle} />
          </p>
        )}

        <form
          onSubmit={onSearch}
          className="mt-6 flex max-w-2xl flex-col sm:flex-row"
        >
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={
              fields.SearchPlaceholder?.value || t('Faq.SearchPlaceholder')
            }
            aria-label={t('Common.Search')}
            className="input-field flex-1 rounded-none bg-surface sm:border-e-0"
          />
          <button
            type="submit"
            className="btn-accent h-[44px] rounded-none whitespace-nowrap px-7"
          >
            {t('Common.Search')}
          </button>
        </form>

        <div
          className="mt-4 flex flex-wrap gap-2"
          role="tablist"
          aria-label="Filter categories"
        >
          {chips.map((chip) => {
            const isActive = activeChip === chip.value;
            return (
              <button
                key={chip.value}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveChip(chip.value)}
                className={`rounded-[2px] border px-3 py-1.5 text-[13px] font-medium transition-colors ${
                  isActive
                    ? 'border-ink bg-ink text-bg'
                    : 'border-border bg-bg text-ink hover:bg-surface-subtle'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export const SplitDetail = (props: HeroProps): JSX.Element => {
  const t = useDictionary();
  const fields = useResolvedFields(props.fields);
  const showBreadcrumbs = props.params?.ShowBreadcrumbs !== '0';

  const fallbackStats = [
    { label: t('Faculty.Stat.Students'), value: fields.StudentNumber },
    {
      label: t('Faculty.Stat.IndustryPartners'),
      value: fields.IndustryPartners,
    },
    { label: t('Faculty.Stat.TeachingStaff'), value: fields.TeachingStaff },
  ].filter(
    (stat) => stat.value?.value !== undefined && stat.value?.value !== ''
  );

  const metaItems = fields.MetaItems?.length
    ? fields.MetaItems
    : fields.Stats?.length
      ? fields.Stats.map((stat) => ({
          label: stat.label?.value ?? '',
          value: stat.value,
        }))
      : fallbackStats;

  return (
    <section
      className={`section-band border-b border-border bg-bg text-start ${props.params?.styles || ''}`}
    >
      <div className="container-page">
        <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-2 lg:gap-12">
          <div>
            <Breadcrumbs show={showBreadcrumbs} />
            {fields.Eyebrow?.value && (
              <div className="eyebrow mb-3">
                <ContentSdkText field={fields.Eyebrow} />
              </div>
            )}
            {fields.Title?.value && (
              <h1 className="m-0 text-[clamp(2rem,4vw,3rem)] font-bold leading-[1.1] tracking-[-0.02em] text-ink">
                <ContentSdkText field={fields.Title} />
              </h1>
            )}
            {fields.HeroSubtitle?.value && (
              <p className="mt-4 max-w-lg text-base leading-[1.55] text-ink-muted">
                <ContentSdkText field={fields.HeroSubtitle} />
              </p>
            )}
          </div>

          <div className="aspect-[16/10] w-full overflow-hidden rounded-none bg-surface-subtle">
            {fields.HeroImage?.value?.src && (
              <ContentSdkImage
                field={fields.HeroImage}
                loading="eager"
                className="block h-full w-full rounded-none object-cover"
              />
            )}
          </div>
        </div>

        {metaItems.length > 0 && (
          <dl className="mt-12 grid grid-cols-2 gap-6 md:grid-cols-4 md:gap-8">
            {metaItems.map((item, idx) => (
              <div
                key={`${item.label}-${idx}`}
                className="border-t border-border pt-4"
              >
                <dd className="text-[clamp(1.75rem,3vw,2.5rem)] font-bold leading-none text-primary">
                  {item.value?.value !== undefined && (
                    <ContentSdkText field={item.value} />
                  )}
                </dd>
                <dt className="mt-2 text-sm text-ink-muted">{item.label}</dt>
              </div>
            ))}
          </dl>
        )}
      </div>
    </section>
  );
};

function getDroplinkLabel(item?: DroplinkField): string {
  if (!item) return '';
  return (
    item.fields?.Title?.value ||
    item.fields?.Label?.value ||
    item.fields?.Name?.value ||
    item.displayName ||
    item.name ||
    ''
  );
}

function hasFieldValue(field?: { value?: string | number }): boolean {
  return (
    field?.value !== undefined && field?.value !== null && field?.value !== ''
  );
}

function formatDuration(
  value: string | number | undefined,
  t: (key: string, params?: Record<string, string | number>) => string
): string {
  if (value === undefined || value === null || value === '') return '';
  const num = Number(value);
  if (!Number.isNaN(num)) {
    return t('Program.Meta.Years', { 0: num });
  }
  return String(value);
}

export const Default = (props: HeroProps): JSX.Element => {
  const t = useDictionary();
  const { page } = useSitecore();
  const fields = useResolvedFields(props.fields);
  const [programsCount, setProgramsCount] = useState<number | null>(null);
  const [creditHours, setCreditHours] = useState<number | null>(null);

  const routeFields = (page?.layout?.sitecore?.route?.fields ||
    {}) as HeroFields;

  const extractIntake = (field: unknown): string | undefined => {
    if (typeof field === 'string') return field.trim() || undefined;
    const label = getDroplinkLabel(field as DroplinkField | undefined);
    if (label) return label;
    return hasFieldValue(field as { value?: string | number })
      ? String((field as { value?: unknown }).value).trim() || undefined
      : undefined;
  };

  const intakeLabel =
    extractIntake(fields.Intake) ??
    extractIntake(routeFields.Intake) ??
    extractIntake(props.fields?.Intake);

  const isProgram =
    hasFieldValue(fields.DurationYears) ||
    Boolean(getDroplinkLabel(fields.InstructionLanguage)) ||
    Boolean(intakeLabel);

  // Resolve the Program or Faculty item ID from the assigned Hero datasource,
  // or from the page's DataSource Droplink, before falling back to route.itemId
  const entityId =
    props.rendering?.dataSource ||
    fields.DataSource?.id ||
    routeFields.DataSource?.id ||
    page?.layout?.sitecore?.route?.itemId ||
    '';

  const language = page?.locale || 'en';

  useEffect(() => {
    if (!entityId) {
      setProgramsCount(null);
      setCreditHours(null);
      return;
    }

    let cancelled = false;
    const type = isProgram ? 'credits' : 'programs';

    fetch(
      `/api/related-stats?type=${type}&targetId=${encodeURIComponent(entityId)}&language=${encodeURIComponent(language)}`
    )
      .then((res) => (res.ok ? res.json() : { total: null, sum: null }))
      .then((data) => {
        if (cancelled) return;
        if (isProgram) {
          setCreditHours(typeof data.sum === 'number' ? data.sum : null);
          setProgramsCount(null);
        } else {
          setProgramsCount(typeof data.total === 'number' ? data.total : null);
          setCreditHours(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setProgramsCount(null);
          setCreditHours(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isProgram, entityId, language]);

  const programStats = [
    {
      label: t('Program.Meta.Duration'),
      value: hasFieldValue(fields.DurationYears)
        ? { value: formatDuration(fields.DurationYears?.value, t) }
        : undefined,
    },
    {
      label: t('Program.Meta.Language'),
      value: getDroplinkLabel(fields.InstructionLanguage)
        ? { value: getDroplinkLabel(fields.InstructionLanguage) }
        : undefined,
    },
    {
      label: t('Program.Meta.Intake'),
      value: intakeLabel ? { value: intakeLabel } : undefined,
    },
    {
      label: t('Program.Meta.CreditHours'),
      value: creditHours !== null ? { value: creditHours } : undefined,
    },
  ].filter((stat) => hasFieldValue(stat.value));

  const facultyStats = [
    {
      label: t('Nav.Programs'),
      value: programsCount !== null ? { value: programsCount } : undefined,
    },
    { label: t('Faculty.Stat.Students'), value: fields.StudentNumber },
    { label: t('Faculty.Stat.TeachingStaff'), value: fields.TeachingStaff },
    {
      label: t('Faculty.Stat.IndustryPartners'),
      value: fields.IndustryPartners,
    },
  ].filter((stat) => hasFieldValue(stat.value));

  const dynamicStats = (isProgram ? programStats : facultyStats).map(
    (stat) => ({
      label: { value: stat.label },
      value: stat.value,
    })
  );

  const hasValidStats =
    Array.isArray(fields.Stats) &&
    fields.Stats.length > 0 &&
    fields.Stats.every(
      (stat) => hasFieldValue(stat.label) && hasFieldValue(stat.value)
    );

  const stats = hasValidStats ? fields.Stats! : dynamicStats;

  return (
    <section
      className={`section-band border-b border-border bg-bg text-start ${props.params?.styles || ''}`}
    >
      <div className="container-page">
        <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-2 lg:gap-12">
          <div className="aspect-[16/10] w-full overflow-hidden rounded-none bg-surface-subtle">
            {fields.HeroImage?.value?.src && (
              <ContentSdkImage
                field={fields.HeroImage}
                className="block h-full w-full rounded-none object-cover"
              />
            )}
          </div>

          <div>
            {fields.Eyebrow?.value && (
              <div className="eyebrow mb-3">
                <ContentSdkText field={fields.Eyebrow} />
              </div>
            )}
            {fields.Title?.value && (
              <h1 className="m-0 text-[clamp(2rem,4vw,3rem)] font-bold leading-[1.1] tracking-[-0.02em] text-ink">
                <ContentSdkText field={fields.Title} />
              </h1>
            )}
            {fields.HeroSubtitle?.value && (
              <p className="mt-4 max-w-lg text-base leading-[1.55] text-ink-muted">
                <ContentSdkText field={fields.HeroSubtitle} />
              </p>
            )}

            {stats.length > 0 && (
              <div className="mt-8 grid grid-cols-2 gap-6">
                {stats.map((stat, idx) => (
                  <div
                    key={`${String(stat.label?.value ?? idx)}-${idx}`}
                    className="border-t border-border pt-4"
                  >
                    <div className="text-xs leading-[1.4] text-ink-muted">
                      {hasFieldValue(stat.label) && (
                        <ContentSdkText field={stat.label} />
                      )}
                    </div>
                    <div className="mt-1 text-base font-bold leading-[1.3] text-ink">
                      {hasFieldValue(stat.value) && (
                        <ContentSdkText field={stat.value} />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};