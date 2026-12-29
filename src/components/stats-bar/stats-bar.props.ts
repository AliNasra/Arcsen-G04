import type { Field } from '@sitecore-content-sdk/nextjs';
import type { CompatibleDatasource, ComponentProps, GraphQLField } from 'lib/component-props';

type StatItem = {
  id: string;
  value?: GraphQLField<Field<number | string | null> | null> | null;
  label?: GraphQLField<Field<string> | null> | null;
};

export interface StatsBarProps extends ComponentProps {
  fields?: CompatibleDatasource<{
    children?: {
      results?: StatItem[];
    };
  }>;
}