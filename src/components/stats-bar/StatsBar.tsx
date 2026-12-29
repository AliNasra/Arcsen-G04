import { Text } from '@sitecore-content-sdk/nextjs';
import { getDatasource } from 'lib/component-props';
import type { StatsBarProps } from './stats-bar.props';


export const Default = ({ fields, params, page }: StatsBarProps) => {
  const stats = getDatasource(fields)?.children?.results;
  const editing = page.mode.isEditing;

  const hasStats = Array.isArray(stats) && stats.length > 0;

  if (!hasStats && !editing) return null;

  return (
  <div
    id={params.RenderingIdentifier}
    className={`component stats-bar ${params.styles || ''}`}
  >
    <div className="component-content">
      {hasStats ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[24px]">
          {stats.map((stat) => {
            const field = stat.value?.jsonValue;
            const number = String(field?.value ?? '').trim();
            const label = stat.label?.jsonValue;

            return (
              <div
                key={stat.id}
                className="border-t border-[#d9d9d9] pt-[10px]"
              >
                <div className="text-[40px] font-semibold text-[#d64012]">
                  {number || (editing && field?.metadata) ? (
                    <Text field={{ ...field, value: number }} />
                  ) : editing ? (
                    '[NUMBER]'
                  ) : (
                    '—'
                  )}
                </div>

                <div className="text-[16px] text-[#393939]">
                  {label && <Text field={label} />}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <span>StatsBar</span>
      )}
    </div>
  </div>
);
};