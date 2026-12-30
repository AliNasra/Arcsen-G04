import componentMap from '.sitecore/component-map';
import { AppPlaceholder, Text } from '@sitecore-content-sdk/nextjs';
import { getDatasource } from 'lib/component-props';
import type { StudyProgramAccordionProps } from './study-program-accordion.props';

export const Default = ({
  fields,
  params,
  rendering,
  page,
}: StudyProgramAccordionProps) => {
  const datasource = getDatasource(fields);
  const years = datasource?.children?.results ?? [];
  const editing = page.mode.isEditing;
  const groupId = rendering.uid || params.DynamicPlaceholderId;

  if (!years.length && !editing) return null;

  return (
    <section
      id={params.RenderingIdentifier}
      className={`component study-program-accordion ${params.styles || ''}`}
    >
      <div className="component-content">
        <h2 className="mb-6 text-3xl font-semibold">
          <Text field={datasource?.title?.jsonValue ?? { value: 'Study plan' }} />
        </h2>

        {years.map((year, index) => (
          <details
            key={year.id}
            name={!editing && groupId ? `study-program-${groupId}` : undefined}
            open={editing || index === 0}
            className="group border-b border-gray-300"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between py-5 font-semibold">
              <Text field={year.title?.jsonValue ?? { value: `Year ${index + 1}` }} />

              <span aria-hidden="true" className="group-open:hidden">+</span>
              <span aria-hidden="true" className="hidden group-open:inline">−</span>
            </summary>

            <div className="pb-5">
              <AppPlaceholder
                name={`studyprogramaccordion-${index + 1}-{*}`}
                rendering={rendering}
                page={page}
                componentMap={componentMap}
              />
            </div>
          </details>
        ))}

        {!years.length && editing && <p>Select a study plan datasource.</p>}
      </div>
    </section>
  );
};