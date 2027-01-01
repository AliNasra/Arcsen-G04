import type { Field } from '@sitecore-content-sdk/nextjs';
import type {
    CompatibleDatasource,
    ComponentProps,
    GraphQLField,
} from 'lib/component-props';

type StudyProgramYear = {
  id: string;
  title?: GraphQLField<Field<string> | null> | null;
};

export interface StudyProgramAccordionProps extends ComponentProps {
  fields?: CompatibleDatasource<{
    title?: GraphQLField<Field<string> | null> | null;
    children?: {
      results?: StudyProgramYear[];
    };
  }>;
}