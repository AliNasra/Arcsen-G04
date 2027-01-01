import type { Field } from '@sitecore-content-sdk/nextjs';
import type {
    CompatibleDatasource,
    ComponentProps,
    GraphQLField,
} from 'lib/component-props';

type FAQItem = {
  id: string;
  question?: GraphQLField<Field<string> | null> | null;
  answer?: GraphQLField<Field<string> | null> | null;
};

type FAQCategory = {
  id: string;
  title?: GraphQLField<Field<string> | null> | null;
  children?: {
    results?: FAQItem[];
  };
};

export interface FAQProps extends ComponentProps {
  fields?: CompatibleDatasource<{
    children?: {
      results?: FAQCategory[];
    };
  }>;
}